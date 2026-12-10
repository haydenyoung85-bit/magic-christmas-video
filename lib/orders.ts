import { put } from "@vercel/blob";
import { getRedis, getResend } from "./clients";
import { buildPrompt } from "./prompt";
import { getVideoProvider } from "./video";
import { requireEnv, siteUrl } from "./env";

export const ORDER_TTL = 60 * 60 * 24 * 30; // 30 days
const MAX_PROCESSING_MS = 30 * 60 * 1000;

export type OrderStatus = "awaiting_payment" | "paid" | "processing" | "ready" | "failed";

export interface Order {
  id: string;
  status: OrderStatus;
  photoUrl: string;
  names: string[];
  message: string;
  email: string;
  jobId?: string;
  videoUrl?: string;
  error?: string;
  createdAt: number;
  startedAt?: number;
}

const key = (id: string) => `mcv:order:${id}`;

export async function getOrder(id: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return (await getRedis().get<Order>(key(id))) ?? null;
}

export async function saveOrder(o: Order): Promise<void> {
  await getRedis().set(key(o.id), o, { ex: ORDER_TTL });
}

async function update(id: string, patch: Partial<Order>): Promise<Order | null> {
  const o = await getOrder(id);
  if (!o) return null;
  const next = { ...o, ...patch };
  await saveOrder(next);
  return next;
}

const emailKey = (email: string) => `mcv:email:${email.trim().toLowerCase()}`;

export async function indexOrderByEmail(email: string, id: string): Promise<void> {
  const r = getRedis();
  await r.lpush(emailKey(email), id);
  await r.ltrim(emailKey(email), 0, 9);
  await r.expire(emailKey(email), ORDER_TTL);
}

/** Fallback when Gumroad did not pass our order id: newest order from that email still waiting for payment. */
export async function findAwaitingOrderByEmail(email: string, maxAgeMs?: number): Promise<string | null> {
  const ids = await getRedis().lrange<string>(emailKey(email), 0, 9);
  for (const id of ids) {
    const o = await getOrder(id);
    if (o && o.status === "awaiting_payment" && (maxAgeMs === undefined || Date.now() - o.createdAt <= maxAgeMs)) return id;
  }
  return null;
}

/** Atomic "only once" guard. Returns true for the single caller that wins. */
export async function lockOnce(name: string, ttl = ORDER_TTL): Promise<boolean> {
  return (await getRedis().set(`mcv:lock:${name}`, "1", { nx: true, ex: ttl })) === "OK";
}
export const unlock = (name: string) => getRedis().del(`mcv:lock:${name}`);

/** Called after a verified Gumroad sale. Safe to call many times. */
export async function markPaidAndStart(orderId: string): Promise<void> {
  const order = await getOrder(orderId);
  if (!order) return;
  if (!(await lockOnce(`started:${orderId}`))) return;
  try {
    await update(orderId, { status: "paid" });
    const { jobId } = await getVideoProvider().start({
      imageUrl: order.photoUrl,
      prompt: buildPrompt({ names: order.names, message: order.message }),
      orderId,
    });
    await update(orderId, { status: "processing", jobId, startedAt: Date.now() });
    await sendPaidEmail(order);
  } catch (e) {
    await unlock(`started:${orderId}`); // let the next ping retry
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

  let result;
  try {
    result = await getVideoProvider().check(order.jobId);
  } catch {
    return order; // temporary problem, try again on next poll
  }
  if (result.status === "processing") return order;
  if (result.status === "failed") {
    return update(orderId, { status: "failed", error: result.error || "Video failed" });
  }

  // succeeded: only one caller finalizes at a time
  if (!(await lockOnce(`finalize:${orderId}`, 300))) return order;
  try {
    const src = await fetch(result.videoUrl!);
    if (!src.ok || !src.body) throw new Error("Could not download video");
    const blob = await put(`videos/${orderId}.mp4`, src.body, {
      access: "public",
      contentType: "video/mp4",
      addRandomSuffix: true,
    });
    const ready = await update(orderId, { status: "ready", videoUrl: blob.url });
    if (ready) await sendReadyEmail(ready);
    return ready;
  } catch {
    await unlock(`finalize:${orderId}`);
    return order;
  }
}

export function downloadPath(orderId: string, base?: string) {
  return `${base ?? siteUrl()}/api/orders/${orderId}/download`;
}

async function sendReadyEmail(order: Order): Promise<void> {
  if (!process.env.RESEND_API_KEY || !(await lockOnce(`email:${order.id}`))) return;
  try {
    const link = downloadPath(order.id);
    const { error } = await getResend().emails.send({
      from: requireEnv("EMAIL_FROM"),
      to: order.email,
      subject: "Your Christmas video is ready 🎄",
      html: `<div style="font-family:Arial,sans-serif;font-size:20px;color:#2B1A14;background:#FFF8EC;padding:24px;max-width:520px">
<h1 style="color:#B3121F;font-size:28px">Your Christmas video is ready!</h1>
<p>Tap the button below to download it and share it with your family.</p>
<p><a href="${link}" style="display:block;background:#B3121F;color:#fff;text-decoration:none;text-align:center;font-size:24px;font-weight:bold;padding:20px;border-radius:14px">Download My Video</a></p>
<p>Merry Christmas!</p></div>`,
    });
    if (error) throw new Error(error.message);
  } catch {
    await unlock(`email:${order.id}`); // allow a later retry; the video itself is already saved
  }
}

async function sendPaidEmail(order: Order): Promise<void> {
  if (!process.env.RESEND_API_KEY || !(await lockOnce(`paidmail:${order.id}`))) return;
  try {
    const link = `${siteUrl()}/processing/${order.id}`;
    await getResend().emails.send({
      from: requireEnv("EMAIL_FROM"),
      to: order.email,
      subject: "We got your order! Your video is being made 🎁",
      html: `<div style="font-family:Arial,sans-serif;font-size:20px;color:#2B1A14;background:#FFF8EC;padding:24px;max-width:520px">
<h1 style="color:#B3121F;font-size:28px">Thank you! We are making your video.</h1>
<p>It usually takes 2 to 5 minutes. We will email you again the moment it is ready. You can also watch its progress here:</p>
<p><a href="${link}" style="display:block;background:#1F6B3A;color:#fff;text-decoration:none;text-align:center;font-size:24px;font-weight:bold;padding:20px;border-radius:14px">See My Video Page</a></p>
<p>Merry Christmas!</p></div>`,
    });
  } catch {
    await unlock(`paidmail:${order.id}`);
  }
}
