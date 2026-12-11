import Stripe from "stripe";
import { Redis } from "@upstash/redis";
import { Resend } from "resend";
import { Ratelimit } from "@upstash/ratelimit";
import { requireEnv } from "./env";

let stripe: Stripe | null = null;
export function getStripe(): Stripe {
  return (stripe ??= new Stripe(requireEnv("STRIPE_SECRET_KEY")));
}

let redis: Redis | null = null;
export function hasRedisEnv(): boolean {
  return !!((process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) ||
    (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN));
}
export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL || requireEnv("KV_REST_API_URL"),
      token: process.env.UPSTASH_REDIS_REST_TOKEN || requireEnv("KV_REST_API_TOKEN"),
    });
  }
  return redis;
}

let resend: Resend | null = null;
export function getResend(): Resend {
  return (resend ??= new Resend(requireEnv("RESEND_API_KEY")));
}

let limiter: Ratelimit | null = null;
/** Returns null (no limiting) only outside production when Redis is not configured. */
export function getLimiter(): Ratelimit | null {
  if (!hasRedisEnv()) {
    if (process.env.NODE_ENV === "production") throw new Error("Redis is required for rate limiting in production");
    return null;
  }
  return (limiter ??= new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(5, "10 m"),
    prefix: "mcv:rl",
  }));
}

export const PREVIEW_LIMIT = 2;
let previewLimiter: Ratelimit | null = null;
/** Free previews cost real money to generate: max 2 per IP per 24 hours. Same null rule as getLimiter. */
export function getPreviewLimiter(): Ratelimit | null {
  if (!hasRedisEnv()) {
    if (process.env.NODE_ENV === "production") throw new Error("Redis is required for rate limiting in production");
    return null;
  }
  return (previewLimiter ??= new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(PREVIEW_LIMIT, "24 h"),
    prefix: "mcv:rl:preview",
  }));
}
