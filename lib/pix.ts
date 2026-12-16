import type Stripe from "stripe";
import { getRedis, getStripe } from "./clients";
import { getOrder, handlePaid, lockOnce, unlock, update, type Order } from "./orders";
import { cancelAbandoned, markEmailPaid, unsubToken } from "./abandon";
import { logFunnelEvent } from "./funnel";
import { emailEnabled, sendPixPendingMail, sendPixRecoveryMail } from "./email";
import { siteUrl } from "./env";
import { getSiteConfig } from "./site-config";

export const PIX_PENDING = "mcv:pix:pending";
export const PIX_ABANDONED = "mcv:pix:abandoned";
/** Seconds the inline Pix QR stays valid. */
export const PIX_EXPIRES_SECONDS = 20 * 60;
const PAID = "mcv:paid";
const UNSUB = "mcv:unsub";

/** Brazilian CPF check digits (11 digits, not all the same). */
export function isCpf(raw: unknown): string | null {
  const d = String(raw ?? "").replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return null;
  const calc = (n: number) => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]) ? d : null;
}

const ATTRIB_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"] as const;
/** UTM + fbclid from a JSON string the browser saved on landing. Unknown keys dropped, values trimmed. */
export function cleanAttrib(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const o = JSON.parse(String(raw ?? "{}")) as Record<string, unknown>;
    for (const k of ATTRIB_KEYS) {
      const v = o?.[k];
      if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, k === "fbclid" ? 255 : 120);
    }
  } catch {
    // ignore
  }
  return out;
}

export type PixQr = { png: string; svg: string; data: string; expiresAt: number; hostedUrl?: string };
export function qrFrom(pi: Stripe.PaymentIntent): PixQr | null {
  const q = pi.next_action?.pix_display_qr_code;
  if (!q?.data) return null;
  return { png: q.image_url_png ?? "", svg: q.image_url_svg ?? "", data: q.data, expiresAt: (q.expires_at ?? 0) * 1000, hostedUrl: q.hosted_instructions_url ?? undefined };
}

/** Marks an inline-Pix order paid and starts delivery (same pipeline as Checkout). Idempotent. */
export async function fulfillPixIntent(pi: Stripe.PaymentIntent): Promise<void> {
  const orderId = pi.metadata?.orderId;
  if (!orderId || pi.status !== "succeeded") return;
  const cur = await getOrder(orderId);
  if (!cur) return;
  const stripeEmail = pi.receipt_email ?? (typeof pi.latest_charge === "object" && pi.latest_charge ? pi.latest_charge.billing_details?.email : null) ?? null;
  await update(orderId, { paidCents: pi.amount_received || pi.amount, currency: "brl", payMethod: "pix", ...(!cur.email && stripeEmail ? { email: stripeEmail } : {}) });
  await handlePaid(orderId);
  await getRedis().zrem(PIX_PENDING, orderId).catch(() => 0);
  await getRedis().zrem(PIX_ABANDONED, orderId).catch(() => 0);
  if (!cur.sample && (await lockOnce(`funnel:paid:${orderId}`))) {
    const o = (await getOrder(orderId)) ?? cur;
    const extra = { email: o.email || undefined, orderId, lang: o.locale, device: o.device ?? null, variant: o.variant ?? null, ...(o.sessionId ? { sessionId: o.sessionId } : {}) };
    await logFunnelEvent("pix_paid", extra);
    await logFunnelEvent("payment_completed", extra);
  }
  const buyer = (await getOrder(orderId))?.email || stripeEmail;
  if (buyer) await markEmailPaid(buyer);
}

/** While the QR is open the page polls the order; we ask Stripe directly so payment shows up even before the webhook. */
export async function checkPixOrder(order: Order): Promise<Order> {
  if (order.status !== "awaiting_payment" || !order.pixIntentId) return order;
  if (!(await lockOnce(`pixpoll:${order.id}`, 2))) return order;
  try {
    const pi = await getStripe().paymentIntents.retrieve(order.pixIntentId);
    if (pi.status === "succeeded") {
      await fulfillPixIntent(pi);
      return (await getOrder(order.id)) ?? order;
    }
  } catch (e) {
    console.error("[pix] poll check failed", e);
  }
  return order;
}

/** One friendly PT-BR "your Pix expired, preview still saved" email per order (and per address per day). Never throws. */
export async function sendPixRecovery(orderId: string): Promise<boolean> {
  try {
    const o = await getOrder(orderId);
    if (!o || o.status !== "awaiting_payment" || o.sample || !o.email || !emailEnabled()) return false;
    const e = o.email.trim().toLowerCase();
    const redis = getRedis();
    const [paid, unsub] = await Promise.all([redis.sismember(PAID, e), redis.sismember(UNSUB, e)]);
    if (paid || unsub) return false;
    if (!(await lockOnce(`pixrecovery:${orderId}`))) return false;
    if (!(await lockOnce(`pixrecovery:email:${e}`, 60 * 60 * 24))) return false;
    // This replaces the generic abandoned-preview reminder for this person (never two nudges).
    await cancelAbandoned(e);
    await lockOnce(`abandon:${e}`, 60 * 60 * 24 * 365);
    const base = siteUrl();
    const token = await unsubToken(e);
    try {
      await sendPixRecoveryMail({
        to: o.email.trim(),
        names: o.names ?? [],
        imageUrl: o.previewId ? `${base}/api/preview-image/${o.previewId}` : "",
        resumeUrl: `${base}/pt-br/${o.variant === "start" ? "start" : "create"}?resume=${o.id}`,
        unsubscribeUrl: `${base}/api/unsubscribe?email=${encodeURIComponent(e)}&token=${token}`,
      });
    } catch (err) {
      await unlock(`pixrecovery:${orderId}`).catch(() => {});
      await unlock(`pixrecovery:email:${e}`).catch(() => {});
      throw err;
    }
    await update(orderId, { pixRecoveryAt: Date.now() });
    return true;
  } catch (err) {
    console.error("[pix] recovery failed", err);
    return false;
  }
}

/** Moves an unpaid inline-Pix order from pending to the abandoned list (admin follow-up) and nudges once. */
export async function abandonPix(orderId: string, opts: { cancelIntent?: boolean } = {}): Promise<void> {
  const o = await getOrder(orderId);
  const redis = getRedis();
  if (!o || o.status !== "awaiting_payment") {
    await redis.zrem(PIX_PENDING, orderId);
    return;
  }
  if (opts.cancelIntent && o.pixIntentId) {
    try {
      const pi = await getStripe().paymentIntents.retrieve(o.pixIntentId);
      if (pi.status === "succeeded") return void (await fulfillPixIntent(pi));
      if (pi.status !== "canceled") await getStripe().paymentIntents.cancel(o.pixIntentId);
    } catch (e) {
      console.error("[pix] cancel on abandon failed", e);
    }
  }
  await redis.zrem(PIX_PENDING, orderId);
  if (!o.sample) await redis.zadd(PIX_ABANDONED, { score: o.createdAt, member: orderId });
  await redis.zremrangebyrank(PIX_ABANDONED, 0, -201);
  await sendPixRecovery(orderId);
}

/** Recovery check: pending inline-Pix orders past their deadline. Bounded and safe to call often. */
export async function sweepPix(limit = 15): Promise<number> {
  const ids = await getRedis().zrange<string[]>(PIX_PENDING, 0, Date.now(), { byScore: true, offset: 0, count: limit });
  for (const id of ids) await abandonPix(String(id), { cancelIntent: true }).catch((e) => console.error("[pix] sweep item failed", e));
  return ids.length;
}

export async function maybeSweepPix(): Promise<void> {
  try {
    if (await lockOnce("pixsweep", 120)) await sweepPix();
  } catch (e) {
    console.error("[pix] sweep failed", e);
  }
}

export async function pixDeadline(createdAt: number): Promise<number> {
  const mins = Math.max((await getSiteConfig()).settings.pixRecoveryMinutes, PIX_EXPIRES_SECONDS / 60);
  return createdAt + mins * 60 * 1000 + 30 * 1000;
}

export type PixListRow = { id: string; names: string; email: string; whatsapp: string; cents: number; status: string; createdAt: number; variant: string; device: string; recovered: boolean };
export async function listPix(key: string, n = 40): Promise<PixListRow[]> {
  const redis = getRedis();
  const ids = await redis.zrange<string[]>(key, 0, n - 1, { rev: true });
  if (!ids.length) return [];
  const rows = await redis.mget<(Order | null)[]>(...ids.map((i) => `mcv:order:${i}`));
  return rows
    .filter((o): o is Order => !!o)
    .map((o) => ({ id: o.id, names: (o.names ?? []).join(", "), email: o.email ?? "", whatsapp: o.whatsapp ?? "", cents: o.amountCents ?? 0, status: o.status, createdAt: o.createdAt, variant: o.variant ?? "default", device: o.device ?? "", recovered: !!o.pixRecoveryAt }));
}

/**
 * Sent the moment the Pix QR is created: the Copia e Cola code plus a link that shows the video once paid.
 * If the Facebook in-app browser closes during the bank-app switch, the buyer can still pay and get the video. Never throws.
 */
export async function sendPixPending(orderId: string, pixCode: string): Promise<boolean> {
  try {
    const o = await getOrder(orderId);
    if (!o || o.status !== "awaiting_payment" || o.sample || !o.email || !emailEnabled()) return false;
    const e = o.email.trim().toLowerCase();
    if (await getRedis().sismember(UNSUB, e)) return false;
    if (!(await lockOnce("pixpending:" + orderId))) return false;
    const base = siteUrl();
    const token = await unsubToken(e);
    await sendPixPendingMail({
      to: o.email.trim(),
      names: o.names ?? [],
      pixCode,
      orderUrl: base + "/processing/" + o.id + "?lang=pt-br",
      unsubscribeUrl: base + "/api/unsubscribe?email=" + encodeURIComponent(e) + "&token=" + token,
    });
    return true;
  } catch (err) {
    console.error("[pix] pending mail failed", err);
    return false;
  }
}
