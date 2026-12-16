import { Ratelimit } from "@upstash/ratelimit";
import { getRedis, hasRedisEnv } from "./clients";

export const PREVIEW_TTL = 60 * 60 * 24; // 24 hours

/** Server-only record. cleanCartoonUrl is never sent to the browser. */
export interface Preview {
  previewId: string;
  cleanCartoonUrl: string;
  watermarkedUrl: string;
  photoUrl: string;
  email: string;
  names: string[];
  createdAt: number;
  locale?: "en" | "es" | "pt-br" | "de";
  /** Greeting + cartoon with NO watermark (sold as the $14.99 photo). Never sent to the browser. */
  cleanGreetingUrl?: string;
  /** Watermarked moving preview: the opening seconds of the exact paid Seedance clip. */
  clipStatus?: "pending" | "ready" | "failed";
  clipJobId?: string;
  clipStartedAt?: number;
  clipReadyAt?: number;
  /** Clean 5s Seedance clip, reused on payment so buyers are not generated twice. Never sent to the browser. */
  cleanClipUrl?: string;
  /** Watermarked opening of the story film (about 11s) shown before payment. Dedication is not in it. */
  watermarkedClipUrl?: string;
  /** Browser session id, copied onto funnel events for this preview. */
  sessionId?: string;
}

const key = (id: string) => `mcv:preview:${id}`;
export const cacheKeyFor = (hash: string) => `mcv:previewcache:${hash}`;

export async function getPreview(id: string | null | undefined): Promise<Preview | null> {
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return null;
  return (await getRedis().get<Preview>(key(id))) ?? null;
}

export async function savePreview(p: Preview): Promise<void> {
  await getRedis().set(key(p.previewId), p, { ex: PREVIEW_TTL });
}

/**
 * Cost guardrail. Every real preview is one paid google/nano-banana call on Replicate (~$0.039 each, ~2x on the
 * automatic retry), so the per-IP cap follows settings.previewLimitPer24h (admin) with a safe default of 3.
 * Raise it in /admin only with the cost math in mind (shared Brazilian carrier IPs vs spend).
 */
export const PREVIEW_IP_LIMIT_DEFAULT = 3;
const PREVIEW_EMAIL_LIMIT = 3;

const limiters = new Map<number, { email: Ratelimit; ip: Ratelimit }>();
/** Free previews per IP (admin setting, default 3, max 100) and per email (3) per 24 hours. Null only in local dev without Redis. */
export function getPreviewLimiters(ipLimit: number = PREVIEW_IP_LIMIT_DEFAULT): { email: Ratelimit; ip: Ratelimit } | null {
  if (!hasRedisEnv()) {
    if (process.env.NODE_ENV === "production") throw new Error("Redis is required for preview limits in production");
    return null;
  }
  const n = Math.min(100, Math.max(1, Math.floor(ipLimit) || PREVIEW_IP_LIMIT_DEFAULT));
  let l = limiters.get(n);
  if (!l) {
    l = {
      email: new Ratelimit({ redis: getRedis(), limiter: Ratelimit.fixedWindow(PREVIEW_EMAIL_LIMIT, "24 h"), prefix: "mcv:pv:email" }),
      ip: new Ratelimit({ redis: getRedis(), limiter: Ratelimit.fixedWindow(n, "24 h"), prefix: "mcv:pv:ip" }),
    };
    limiters.set(n, l);
  }
  return l;
}

export type PreviewCredit = { ipKey: string; emailKey?: string };

/**
 * Counts a free preview only when generation succeeds. Call releasePreviewCredit if the model fails
 * so a failed try does not use up the daily cap.
 */
export async function reservePreviewCredit(ip: string, email: string, ipLimit: number): Promise<PreviewCredit | "limited" | "skip"> {
  if (!hasRedisEnv()) return "skip";
  const redis = getRedis();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
  const cap = Math.min(100, Math.max(1, Math.floor(ipLimit) || PREVIEW_IP_LIMIT_DEFAULT));
  const ipKey = `mcv:pvcount:ip:${day}:${ip.slice(0, 80)}`;
  const n = await redis.incr(ipKey);
  if (n === 1) await redis.expire(ipKey, 60 * 60 * 48);
  if (n > cap) {
    await redis.decr(ipKey).catch(() => {});
    return "limited";
  }
  const norm = email.trim().toLowerCase();
  if (!norm) return { ipKey };
  const emailKey = `mcv:pvcount:email:${day}:${norm.slice(0, 200)}`;
  const e = await redis.incr(emailKey);
  if (e === 1) await redis.expire(emailKey, 60 * 60 * 48);
  if (e > PREVIEW_EMAIL_LIMIT) {
    await redis.decr(emailKey).catch(() => {});
    await redis.decr(ipKey).catch(() => {});
    return "limited";
  }
  return { ipKey, emailKey };
}

export async function releasePreviewCredit(credit: PreviewCredit | "limited" | "skip" | null): Promise<void> {
  if (!credit || credit === "limited" || credit === "skip") return;
  const redis = getRedis();
  await redis.decr(credit.ipKey).catch(() => {});
  if (credit.emailKey) await redis.decr(credit.emailKey).catch(() => {});
}
