import { getRedis, hasRedisEnv } from "./clients";
import { toLocale, type Locale } from "./locale";

export const FUNNEL_EVENTS = [
  "homepage_view",
  "create_view",
  "photo_uploaded",
  "preview_requested",
  "preview_shown",
  "checkout_started",
  "payment_completed",
] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

export const CLIENT_FUNNEL_EVENTS = ["homepage_view", "create_view", "photo_uploaded", "preview_shown"] as const;
export type ClientFunnelEvent = (typeof CLIENT_FUNNEL_EVENTS)[number];

export const FUNNEL_LABELS: Record<FunnelEvent, string> = {
  homepage_view: "Homepage view",
  create_view: "Create page view",
  photo_uploaded: "Photo uploaded",
  preview_requested: "Preview requested",
  preview_shown: "Preview shown",
  checkout_started: "Checkout started",
  payment_completed: "Payment completed",
};

export const EVENTS_KEY = "funnel:events";
const KEEP_SECONDS = 90 * 24 * 60 * 60;
const TZ = "America/Chicago";

export type FunnelEntry = { ts: number; event: FunnelEvent; email?: string; orderId?: string; lang?: Locale };
export type DayCounts = Record<FunnelEvent, number>;
/** Per-language daily counts, stored in the same day hash as "<event>:en" / "<event>:es". */
export type LangDayCounts = Record<Locale, DayCounts>;

/** YYYY-MM-DD in America/Chicago. */
export function chicagoDate(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** The last n Chicago dates, newest first. */
export function lastChicagoDates(n: number, now: Date = new Date()): string[] {
  const [y, m, d] = chicagoDate(now).split("-").map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10));
}

export const dayKey = (date: string) => `funnel:day:${date}`;

export function emptyCounts(): DayCounts {
  return Object.fromEntries(FUNNEL_EVENTS.map((e) => [e, 0])) as DayCounts;
}

/** Record one funnel event. Never throws and never rejects, so it can't break a visitor flow. */
export async function logFunnelEvent(event: FunnelEvent, extra: { email?: string; orderId?: string; lang?: Locale } = {}): Promise<void> {
  try {
    if (!hasRedisEnv()) return;
    const redis = getRedis();
    const entry: FunnelEntry = { ts: Date.now(), event };
    if (extra.email) entry.email = extra.email.trim().toLowerCase().slice(0, 200);
    if (extra.orderId) entry.orderId = extra.orderId.slice(0, 64);
    const lang: Locale = toLocale(extra.lang);
    entry.lang = lang;
    const dk = dayKey(chicagoDate());
    const p = redis.pipeline();
    p.hincrby(dk, event, 1);
    p.hincrby(dk, `${event}:${lang}`, 1);
    p.expire(dk, KEEP_SECONDS);
    p.lpush(EVENTS_KEY, JSON.stringify(entry));
    p.ltrim(EVENTS_KEY, 0, 499);
    p.expire(EVENTS_KEY, KEEP_SECONDS);
    await p.exec();
  } catch (e) {
    console.error(`[funnel] could not log ${event}`, e);
  }
}

/** Daily counts for the given Chicago dates (zeros when a day has no data). */
export async function getFunnelDays(dates: string[]): Promise<Record<string, DayCounts>> {
  const out: Record<string, DayCounts> = {};
  for (const d of dates) out[d] = emptyCounts();
  try {
    if (!hasRedisEnv() || dates.length === 0) return out;
    const pipe = getRedis().pipeline();
    for (const d of dates) pipe.hgetall(dayKey(d));
    const rows = await pipe.exec<(Record<string, string | number> | null)[]>();
    dates.forEach((d, i) => {
      const row = rows[i];
      if (!row) return;
      for (const e of FUNNEL_EVENTS) out[d][e] = Number(row[e] ?? 0) || 0;
    });
  } catch (e) {
    console.error("[funnel] could not read daily counts", e);
  }
  return out;
}

/** Per-language counts for one Chicago date. Days logged before language tagging count as English-unknown (0/0). */
export async function getFunnelLangDay(date: string): Promise<LangDayCounts> {
  const out: LangDayCounts = { en: emptyCounts(), es: emptyCounts(), "pt-br": emptyCounts() };
  try {
    if (!hasRedisEnv()) return out;
    const row = await getRedis().hgetall<Record<string, string | number>>(dayKey(date));
    if (!row) return out;
    for (const e of FUNNEL_EVENTS) {
      out.en[e] = Number(row[`${e}:en`] ?? 0) || 0;
      out.es[e] = Number(row[`${e}:es`] ?? 0) || 0;
      out["pt-br"][e] = Number(row[`${e}:pt-br`] ?? 0) || 0;
    }
  } catch (e) {
    console.error("[funnel] could not read language counts", e);
  }
  return out;
}

/** Latest events, newest first. */
export async function getRecentFunnelEvents(n = 50): Promise<FunnelEntry[]> {
  try {
    if (!hasRedisEnv()) return [];
    const rows = await getRedis().lrange<FunnelEntry | string>(EVENTS_KEY, 0, n - 1);
    return rows
      .map((r) => {
        if (typeof r === "string") {
          try {
            return JSON.parse(r) as FunnelEntry;
          } catch {
            return null;
          }
        }
        return r;
      })
      .filter((r): r is FunnelEntry => !!r && typeof r.ts === "number");
  } catch (e) {
    console.error("[funnel] could not read recent events", e);
    return [];
  }
}
