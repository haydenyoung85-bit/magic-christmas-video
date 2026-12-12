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
  locale?: "en" | "es" | "pt-br";
  /** Greeting + cartoon with NO watermark (sold as the $14.99 photo). Never sent to the browser. */
  cleanGreetingUrl?: string;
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

let emailLimiter: Ratelimit | null = null;
let ipLimiter: Ratelimit | null = null;
/** Three free previews per email and three per IP address per 24 hours. Null only in local dev without Redis. */
export function getPreviewLimiters(): { email: Ratelimit; ip: Ratelimit } | null {
  if (!hasRedisEnv()) {
    if (process.env.NODE_ENV === "production") throw new Error("Redis is required for preview limits in production");
    return null;
  }
  emailLimiter ??= new Ratelimit({ redis: getRedis(), limiter: Ratelimit.fixedWindow(3, "24 h"), prefix: "mcv:pv:email" });
  ipLimiter ??= new Ratelimit({ redis: getRedis(), limiter: Ratelimit.fixedWindow(3, "24 h"), prefix: "mcv:pv:ip" });
  return { email: emailLimiter, ip: ipLimiter };
}
