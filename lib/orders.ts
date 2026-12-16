import { put } from "@vercel/blob";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { composeGiftVideo } from "./video/compose";
import { getRedis, getResend } from "./clients";
import { buildPrompt } from "./prompt";
import { getVideoProvider } from "./video";
import { requireEnv, siteUrl } from "./env";
import { emailEnabled, sendPaidMail, sendPhotoReadyMail, sendVideoReadyMail } from "./email";
import { localePath, qLang, type Currency, type Locale } from "./locale";
import { getPreview } from "./preview";
import { ensurePreviewClip } from "./previewClip";

export const ORDER_TTL = 60 * 60 * 24 * 30; // 30 days
const MAX_PROCESSING_MS = 30 * 60 * 1000;

export type OrderStatus = "awaiting_payment" | "paid" | "processing" | "ready" | "failed";

export interface Order {
  id: string;
  status: OrderStatus;
  photoUrl: string;
  /** Clean cartoon still from the free preview; when set, the video skips the cartoonize step. */
  cartoonUrl?: string;
  previewId?: string;
  names: string[];
  message: string;
  email: string;
  recipientEmail?: string;
  sample?: boolean;
  jobId?: string;
  videoUrl?: string;
  error?: string;
  createdAt: number;
  startedAt?: number;
  /** Language of the order: Spanish orders say "Feliz Navidad, {name}!". */
  locale?: Locale;
  /** "photo" = clean unwatermarked cartoon photo only ($14.99). Default "video". */
  product?: "video" | "photo";
  /** What Stripe charged, in cents (0 for a redeemed second video). */
  amountCents?: number;
  /** "brl" for /pt-br orders (amountCents is then centavos). Missing = "usd". */
  currency?: Currency;
  /** Clean (no watermark) greeting photo delivered for photo-only orders. */
  cleanPhotoUrl?: string;
  /** Bought the "second video for $19.99" add-on. bonusToken unlocks it once. */
  bundle?: boolean;
  bonusToken?: string;
  /** On the parent: the second video's order id once redeemed. */
  bonusOrderId?: string;
  /** On a second video: the order that paid for it. */
  bonusOf?: string;
  /** Post-payment half-price 2nd video (Pix): the paid order that unlocked the 50% price. */
  secondOf?: string;
  /** On a $25.00 upgrade order: the photo-only order it animates. */
  upgradeOf?: string;
  /** On a photo-only order: the upgrade order once paid. */
  upgradedTo?: string;
  paidAt?: number;
  /** What Stripe actually collected (session.amount_total), set by the webhook. Revenue uses this first. */
  paidCents?: number;
  /** /pt-br only: how the customer chose to pay. "pix" = 10% off Pix checkout. */
  payMethod?: "pix" | "card";
  /** Optional normalized WhatsApp (55 + DDD + number), /pt-br only. Never shown on public pages. */
  whatsapp?: string;
  /** Analytics: device bucket and landing variant when the order was created. */
  device?: "android" | "ios" | "desktop";
  variant?: "start" | "default";
  /** "start" = /pt-br/start ad offer price. */
  offer?: "start" | "default";
  /** UTM / fbclid captured on landing (short strings). */
  attrib?: Record<string, string>;
  /** Inline Pix (PaymentIntent) fields. */
  pixIntentId?: string;
  /** On-site express wallet (Apple Pay / Google Pay / Link) PaymentIntent. */
  expressIntentId?: string;
  /** Browser session id copied onto funnel events for this order. */
  sessionId?: string;
  pixExpiresAt?: number;
  pixRecoveryAt?: number;
}

const key = (id: string) => `mcv:order:${id}`;
const bonusKey = (id: string) => `mcv:bonus:${id}`;

export async function getOrder(id: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return (await getRedis().get<Order>(key(id))) ?? null;
}

export async function saveOrder(o: Order): Promise<void> {
  await getRedis().set(key(o.id), o, { ex: ORDER_TTL });
}

export async function update(id: string, patch: Partial<Order>): Promise<Order | null> {
  const o = await getOrder(id);
  if (!o) return null;
  const next = { ...o, ...patch };
  await saveOrder(next);
  return next;
}

/** Atomic "only once" guard. Returns true for the single caller that wins. */
export async function lockOnce(name: string, ttl = ORDER_TTL): Promise<boolean> {
  return (await getRedis().set(`mcv:lock:${name}`, "1", { nx: true, ex: ttl })) === "OK";
}
export const unlock = (name: string) => getRedis().del(`mcv:lock:${name}`);

const pageQuery = (o: Pick<Order, "locale">) => qLang(o.locale);

/** Link to redeem the paid second video, or null when there is none left. */
export async function bonusLink(order: Order, absolute = false): Promise<string | null> {
  if (!order.bundle || !order.bonusToken || order.bonusOrderId) return null;
  const active = await getRedis().get<string>(bonusKey(order.id));
  if (!active) return null;
  const p = `${localePath(order.locale ?? "en", "/create")}?bonus=${order.id}&token=${order.bonusToken}`;
  return absolute ? `${siteUrl()}${p}` : p;
}

/** Activates the one second-video credit after payment (idempotent). */
async function activateBonus(order: Order): Promise<void> {
  if (!order.bundle || !order.bonusToken) return;
  await getRedis().set(bonusKey(order.id), order.bonusToken, { nx: true, ex: ORDER_TTL });
}

/** Atomically uses the second-video credit. True only for the single caller with the right token. */
export async function consumeBonus(parentId: string, token: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/.test(parentId) || !/^[0-9a-f-]{36}$/.test(token)) return false;
  const r = await getRedis().eval(
    "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
    [bonusKey(parentId)],
    [token],
  );
  return Number(r) === 1;
}
export async function restoreBonus(parentId: string, token: string): Promise<void> {
  await getRedis().set(bonusKey(parentId), token, { nx: true, ex: ORDER_TTL });
}

/** Called after any successful payment (Stripe webhook or admin test). Safe to call many times. */
export async function handlePaid(orderId: string): Promise<void> {
  const order = await getOrder(orderId);
  if (!order) return;
  if (order.product === "photo") await markPhotoReady(orderId);
  else await markPaidAndStart(orderId);
  const fresh = (await getOrder(orderId)) ?? order;
  await activateBonus(fresh);
  if (fresh.upgradeOf) {
    const photo = await getOrder(fresh.upgradeOf);
    if (photo && !photo.upgradedTo) await update(photo.id, { upgradedTo: fresh.id });
  }
}

/** Photo-only order: no video model at all. The clean photo is ready the moment they pay. */
export async function markPhotoReady(orderId: string): Promise<void> {
  const order = await getOrder(orderId);
  if (!order) return;
  if (!(await lockOnce(`started:${orderId}`))) return;
  const ready = await update(orderId, { status: "ready", paidAt: Date.now() });
  if (ready) await sendPhotoEmail(ready);
}

/** Video order: starts the animation. Safe to call many times. */
export async function markPaidAndStart(orderId: string): Promise<void> {
  const order = await getOrder(orderId);
  if (!order) return;
  if (!(await lockOnce(`started:${orderId}`))) return;
  try {
    await update(orderId, { status: "paid", paidAt: order.paidAt ?? Date.now() });
    // Reuse the moving-preview clip when there is one: it is the exact paid Seedance clip,
    // so the buyer never triggers (or waits for) a second generation. advanceOrder polls it
    // to completion and falls back to the normal provider if it failed.
    let jobId: string | null = null;
    if (order.previewId && !order.sample) {
      try {
        const state = await ensurePreviewClip(order.previewId, { paid: true });
        const preview = await getPreview(order.previewId);
        if (state.status === "pending" || state.status === "ready" || preview?.cleanClipUrl) {
          jobId = `preview-clip:${order.previewId}`;
        }
      } catch (e) {
        console.error(`[preview-clip] paid reuse check failed for ${orderId}, using normal provider`, e);
      }
    }
    if (!jobId) {
      ({ jobId } = await getVideoProvider({ sample: order.sample }).start({
        imageUrl: order.photoUrl,
        cartoonUrl: order.cartoonUrl,
        prompt: buildPrompt({ names: order.names, message: order.message }),
        orderId,
      }));
    }
    await update(orderId, { status: "processing", jobId, startedAt: Date.now() });
    await sendPaidEmail(order);
  } catch (e) {
    await unlock(`started:${orderId}`); // let Stripe's retry try again
    throw e;
  }
}

/** Lazily checks the provider for orders in 'processing'. Driven by polling and webhooks. */
export async function advanceOrder(orderId: string): Promise<Order | null> {
  const order = await getOrder(orderId);
  if (!order || order.status !== "processing" || !order.jobId) return order;

  if (order.startedAt && Date.now() - order.startedAt > MAX_PROCESSING_MS) {
    return update(orderId, { status: "failed", error: "Timed out" });
  }

  let result: { status: "processing" | "succeeded" | "failed"; videoUrl?: string; error?: string };
  if (order.jobId.startsWith("preview-clip:")) {
    // Paid order reusing the moving-preview clip: poll/finalize it; only a terminal failure
    // (with no clean clip saved) falls back to a fresh provider generation.
    const previewId = order.jobId.slice("preview-clip:".length);
    try {
      const state = await ensurePreviewClip(previewId, { paid: true });
      const preview = await getPreview(previewId);
      if (preview?.cleanClipUrl) {
        result = { status: "succeeded", videoUrl: preview.cleanClipUrl };
      } else if (state.status === "pending") {
        return order;
      } else {
        const { jobId } = await getVideoProvider({ sample: order.sample }).start({
          imageUrl: order.photoUrl,
          cartoonUrl: order.cartoonUrl,
          prompt: buildPrompt({ names: order.names, message: order.message }),
          orderId,
        });
        return update(orderId, { jobId, startedAt: Date.now() });
      }
    } catch (e) {
      console.error(`[preview-clip] advance failed for ${orderId}`, e);
      return order; // temporary problem, try again on next poll
    }
  } else {
    try {
      result = await getVideoProvider({ sample: order.sample }).check(order.jobId);
    } catch {
      return order; // temporary problem, try again on next poll
    }
  }
  if (result.status === "processing") return order;
  if (result.status === "failed") {
    return update(orderId, { status: "failed", error: result.error || "Video failed" });
  }

  // succeeded: only one caller finalizes at a time
  if (!(await lockOnce(`finalize:${orderId}`, 300))) return order;
  try {
    const dir = await mkdtemp(path.join(os.tmpdir(), `mcv-${orderId}-`));
    let blob;
    try {
      const rawPath = path.join(dir, "raw.mp4");
      const src = await fetch(result.videoUrl!);
      if (!src.ok || !src.body) throw new Error("Could not download video");
      await pipeline(Readable.fromWeb(src.body as import("node:stream/web").ReadableStream), createWriteStream(rawPath));

      const pullStill = async (url: string | undefined, name: string) => {
        if (!url) return undefined;
        try {
          const dest = path.join(dir, name);
          const res = await fetch(url);
          if (!res.ok || !res.body) return undefined;
          await pipeline(Readable.fromWeb(res.body as import("node:stream/web").ReadableStream), createWriteStream(dest));
          return dest;
        } catch (e) {
          console.error(`[compose] still download failed for ${orderId}`, e);
          return undefined;
        }
      };
      const photoPath = await pullStill(order.photoUrl, "photo.jpg");
      const cartoonPath = await pullStill(order.cartoonUrl, "cartoon.jpg");

      let uploadPath = rawPath;
      try {
        const composedPath = path.join(dir, "gift.mp4");
        await composeGiftVideo({
          inputPath: rawPath,
          outputPath: composedPath,
          names: order.names,
          message: order.message,
          locale: order.locale,
          ...(photoPath ? { photoPath } : {}),
          ...(cartoonPath ? { cartoonPath } : {}),
        });
        uploadPath = composedPath;
      } catch (e) {
        // Customers still get their clip, just without the overlay and music.
        console.error(`[compose] FAILED for order ${orderId}, falling back to the raw clip`, e);
      }
      blob = await put(`videos/${orderId}.mp4`, await readFile(uploadPath), {
        access: "public",
        contentType: "video/mp4",
        addRandomSuffix: true,
      });
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
    const ready = await update(orderId, { status: "ready", videoUrl: blob.url });
    if (ready) await sendReadyEmail(ready);
    return ready;
  } catch (e) {
    console.error(`[finalize] failed for order ${orderId}`, e);
    await unlock(`finalize:${orderId}`);
    return order;
  }
}

export function downloadPath(orderId: string, base?: string) {
  return `${base ?? siteUrl()}/api/orders/${orderId}/download`;
}

async function sendReadyEmail(order: Order): Promise<void> {
  if (!emailEnabled() || !(await lockOnce(`email:${order.id}`))) return;
  try {
    await sendVideoReadyMail({ to: order.email, locale: order.locale, downloadUrl: downloadPath(order.id), bonusUrl: await bonusLink(order, true) });
  } catch {
    await unlock(`email:${order.id}`); // allow a later retry; the video itself is already saved
    return;
  }
  await sendReadyEmailToRecipient(order);
}

async function sendPhotoEmail(order: Order): Promise<void> {
  if (!emailEnabled() || !(await lockOnce(`email:${order.id}`))) return;
  try {
    await sendPhotoReadyMail({
      to: order.email,
      locale: order.locale,
      orderId: order.id,
      downloadUrl: downloadPath(order.id),
      imageUrl: `${downloadPath(order.id)}?inline=1`,
    });
  } catch (e) {
    console.error(`[email] photo delivery failed for order ${order.id}`, e);
    await unlock(`email:${order.id}`).catch(() => {});
  }
}

/** Legacy gift option (orders made before the checkbox was removed). Never affects the buyer's delivery. */
async function sendReadyEmailToRecipient(order: Order): Promise<void> {
  const to = order.recipientEmail?.trim();
  if (!to || to.toLowerCase() === order.email.trim().toLowerCase()) return;
  try {
    if (!(await lockOnce(`recipientmail:${order.id}`))) return;
    const link = downloadPath(order.id);
    const { error } = await getResend().emails.send({
      from: requireEnv("EMAIL_FROM"),
      to,
      subject: "Someone sent you a Magic Christmas Video!",
      html: `<div style="font-family:Arial,sans-serif;font-size:20px;color:#2B1A14;background:#FFF8EC;padding:24px;max-width:520px">
<h1 style="color:#B3121F;font-size:28px">Someone sent you a Magic Christmas Video! 🎄</h1>
<p>A Christmas video was made just for you. Tap the button below to watch it and download it.</p>
<p><a href="${link}" style="display:block;background:#B3121F;color:#fff;text-decoration:none;text-align:center;font-size:24px;font-weight:bold;padding:20px;border-radius:14px">Watch My Video</a></p>
<p>Merry Christmas!</p></div>`,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error(`[email] recipient delivery failed for order ${order.id}`, e);
    await unlock(`recipientmail:${order.id}`).catch(() => {});
  }
}

async function sendPaidEmail(order: Order): Promise<void> {
  if (!emailEnabled() || !(await lockOnce(`paidmail:${order.id}`))) return;
  try {
    await sendPaidMail({ to: order.email, locale: order.locale, orderId: order.id });
  } catch {
    await unlock(`paidmail:${order.id}`);
  }
}

export { pageQuery };
