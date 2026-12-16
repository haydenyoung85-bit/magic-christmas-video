import { getRedis, hasRedisEnv } from "./clients";
import { toLocale, LOCALES, type Locale } from "./locale";
import { DEVICES, VARIANTS, type Device, type Variant } from "./device";

export const FUNNEL_EVENTS = [
  "homepage_view",
  "create_view",
  "photo_uploaded",
  "upload_start",
  "upload_success",
  "upload_fail",
  "sample_used",
  "preview_requested",
  "preview_shown",
  "checkout_started",
  "pix_qr_shown",
  "pix_copied",
  "pix_paid",
  "payment_completed",
  "pick_tap",
  "engaged",
  "quiz_start",
  "quiz_complete",
  "quiz_skip",
  "buy_tap",
  "preview_failed",
  "clip_ready",
  "clip_failed",
  "express_ready",
  "express_click",
  "express_confirm",
  "express_cancel",
  "express_fail",
] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

export const CLIENT_FUNNEL_EVENTS = ["homepage_view", "create_view", "photo_uploaded", "preview_shown", "pix_copied", "upload_start", "upload_success", "upload_fail", "sample_used", "pick_tap", "engaged", "quiz_start", "quiz_complete", "quiz_skip", "buy_tap", "preview_failed", "express_ready", "express_click", "express_confirm", "express_cancel", "express_fail"] as const;

/** Why a phone upload failed (client photo prep). Stored as upload_fail:r:<reason> and upload_fail:d:<device>:r:<reason>. */
export const UPLOAD_FAIL_REASONS = ["heic_convert_fail", "decode_fail", "bad_type", "too_large", "read_fail", "empty_file", "other"] as const;
export type UploadFailReason = (typeof UPLOAD_FAIL_REASONS)[number];
export const toUploadFailReason = (v: unknown): UploadFailReason => ((UPLOAD_FAIL_REASONS as readonly unknown[]).includes(v) ? (v as UploadFailReason) : "other");
export type ClientFunnelEvent = (typeof CLIENT_FUNNEL_EVENTS)[number];

export const FUNNEL_LABELS: Record<FunnelEvent, string> = {
  homepage_view: "Homepage view",
  create_view: "Create page view",
  photo_uploaded: "Photo uploaded",
  upload_start: "Upload started (file picked)",
  upload_success: "Upload ready (compressed)",
  upload_fail: "Upload failed",
  sample_used: "Sample photo tried",
  preview_requested: "Preview requested",
  preview_shown: "Preview shown",
  checkout_started: "Checkout started",
  pix_qr_shown: "Pix QR shown (inline)",
  pix_copied: "Pix code copied",
  pix_paid: "Pix paid (inline)",
  payment_completed: "Payment completed",
  pick_tap: "Photo button tapped",
  engaged: "Visitor touched / scrolled (real human)",
  quiz_start: "Quiz started",
  quiz_complete: "Quiz completed (reached photo)",
  quiz_skip: "Quiz skipped to photo",
  buy_tap: "Buy button tapped",
  preview_failed: "Preview generation failed",
  clip_ready: "Preview clip ready",
  clip_failed: "Preview clip failed",
  express_ready: "Express checkout shown",
  express_click: "Express checkout tapped",
  express_confirm: "Express checkout confirmed",
  express_cancel: "Express checkout cancelled",
  express_fail: "Express checkout failed",
};
/** Short names Hayden uses: upload / generate / preview / buy / pix. */
export const FUNNEL_SHORT: Partial<Record<FunnelEvent, string>> = {
  photo_uploaded: "upload", preview_requested: "generate", preview_shown: "preview", checkout_started: "buy",
  pix_qr_shown: "pix QR", pix_copied: "pix copied", pix_paid: "pix paid", payment_completed: "paid (all)",
};

export const EVENTS_KEY = "funnel:events";
const KEEP_SECONDS = 90 * 24 * 60 * 60;
const TZ = "America/Chicago";

export type FunnelEntry = { ts: number; event: FunnelEvent; email?: string; orderId?: string; lang?: Locale; device?: Device; variant?: Variant; reason?: UploadFailReason; sessionId?: string; durationMs?: number };
export type FunnelExtra = { inapp?: boolean; email?: string; orderId?: string; lang?: Locale; device?: Device | null; variant?: Variant | null; reason?: UploadFailReason; sessionId?: string; durationMs?: number };

/** Client session id (uuid). Blank or junk is dropped so it never becomes a Redis key. */
export function cleanSessionId(v: unknown): string | undefined {
  const s = typeof v === "string" ? v.trim() : "";
  return /^[0-9a-f-]{16,80}$/i.test(s) ? s : undefined;
}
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
export async function logFunnelEvent(event: FunnelEvent, extra: FunnelExtra = {}): Promise<void> {
  try {
    if (!hasRedisEnv()) return;
    const redis = getRedis();
    const entry: FunnelEntry = { ts: Date.now(), event };
    if (extra.email) entry.email = extra.email.trim().toLowerCase().slice(0, 200);
    if (extra.orderId) entry.orderId = extra.orderId.slice(0, 64);
    const lang: Locale = toLocale(extra.lang);
    entry.lang = lang;
    if (extra.device) entry.device = extra.device;
    if (extra.variant) entry.variant = extra.variant;
    const sessionId = cleanSessionId(extra.sessionId);
    if (sessionId) entry.sessionId = sessionId;
    if (typeof extra.durationMs === "number" && extra.durationMs >= 0 && extra.durationMs < 30 * 60 * 1000) entry.durationMs = Math.round(extra.durationMs);
    const dk = dayKey(chicagoDate());
    const p = redis.pipeline();
    p.hincrby(dk, event, 1);
    p.hincrby(dk, `${event}:${lang}`, 1);
    // Language x device and variant breakdowns live in the same day hash (Funnel HQ reads named fields only).
    if (extra.device) {
      p.hincrby(dk, `${event}:${lang}:${extra.device}`, 1);
      p.hincrby(dk, `${event}:d:${extra.device}`, 1);
    }
    if (extra.variant) p.hincrby(dk, `${event}:v:${extra.variant}`, 1);
    // Facebook / Instagram in-app browser split.
    if (extra.inapp) p.hincrby(dk, `${event}:i:1`, 1);
    if (event === "upload_fail" && extra.reason) {
      entry.reason = extra.reason;
      p.hincrby(dk, `upload_fail:r:${extra.reason}`, 1);
      if (extra.device) p.hincrby(dk, `upload_fail:d:${extra.device}:r:${extra.reason}`, 1);
    }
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
  const out: LangDayCounts = { en: emptyCounts(), es: emptyCounts(), "pt-br": emptyCounts(), de: emptyCounts() };
  try {
    if (!hasRedisEnv()) return out;
    const row = await getRedis().hgetall<Record<string, string | number>>(dayKey(date));
    if (!row) return out;
    for (const e of FUNNEL_EVENTS) {
      out.en[e] = Number(row[`${e}:en`] ?? 0) || 0;
      out.es[e] = Number(row[`${e}:es`] ?? 0) || 0;
      out["pt-br"][e] = Number(row[`${e}:pt-br`] ?? 0) || 0;
      out.de[e] = Number(row[`${e}:de`] ?? 0) || 0;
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

export type Matrix = Record<Locale, Record<Device, DayCounts>>;
export type VariantCounts = Record<Variant, DayCounts>;

/** Language x device and variant counts summed over the given Chicago dates. */
export async function getFunnelMatrix(dates: string[]): Promise<{ matrix: Matrix; variants: VariantCounts; devices: Record<Device, DayCounts> }> {
  const matrix = Object.fromEntries(LOCALES.map((l) => [l, Object.fromEntries(DEVICES.map((d) => [d, emptyCounts()]))])) as Matrix;
  const variants = Object.fromEntries(VARIANTS.map((v) => [v, emptyCounts()])) as VariantCounts;
  const devices = Object.fromEntries(DEVICES.map((d) => [d, emptyCounts()])) as Record<Device, DayCounts>;
  try {
    if (!hasRedisEnv() || dates.length === 0) return { matrix, variants, devices };
    const pipe = getRedis().pipeline();
    for (const d of dates) pipe.hgetall(dayKey(d));
    const rows = await pipe.exec<(Record<string, string | number> | null)[]>();
    for (const row of rows) {
      if (!row) continue;
      for (const e of FUNNEL_EVENTS) {
        for (const l of LOCALES) for (const dv of DEVICES) matrix[l][dv][e] += Number(row[`${e}:${l}:${dv}`] ?? 0) || 0;
        for (const v of VARIANTS) variants[v][e] += Number(row[`${e}:v:${v}`] ?? 0) || 0;
        for (const dv of DEVICES) devices[dv][e] += Number(row[`${e}:d:${dv}`] ?? 0) || 0;
      }
    }
  } catch (e) {
    console.error("[funnel] could not read matrix", e);
  }
  return { matrix, variants, devices };
}

export type UploadDiag = {
  devices: Record<Device, { upload_start: number; upload_success: number; upload_fail: number; sample_used: number; reasons: Record<UploadFailReason, number> }>;
  reasons: Record<UploadFailReason, number>;
};

/** Upload start/success/fail/sample counts by device, plus fail reasons, summed over the given Chicago dates. */
export async function getUploadDiag(dates: string[]): Promise<UploadDiag> {
  const zeroR = () => Object.fromEntries(UPLOAD_FAIL_REASONS.map((r) => [r, 0])) as Record<UploadFailReason, number>;
  const devices = Object.fromEntries(DEVICES.map((d) => [d, { upload_start: 0, upload_success: 0, upload_fail: 0, sample_used: 0, reasons: zeroR() }])) as UploadDiag["devices"];
  const reasons = zeroR();
  try {
    if (!hasRedisEnv() || dates.length === 0) return { devices, reasons };
    const pipe = getRedis().pipeline();
    for (const d of dates) pipe.hgetall(dayKey(d));
    const rows = await pipe.exec<(Record<string, string | number> | null)[]>();
    for (const row of rows) {
      if (!row) continue;
      for (const dv of DEVICES) {
        for (const e of ["upload_start", "upload_success", "upload_fail", "sample_used"] as const) devices[dv][e] += Number(row[e + ":d:" + dv] ?? 0) || 0;
        for (const r of UPLOAD_FAIL_REASONS) devices[dv].reasons[r] += Number(row["upload_fail:d:" + dv + ":r:" + r] ?? 0) || 0;
      }
      for (const r of UPLOAD_FAIL_REASONS) reasons[r] += Number(row["upload_fail:r:" + r] ?? 0) || 0;
    }
  } catch (e) {
    console.error("[funnel] could not read upload diagnostics", e);
  }
  return { devices, reasons };
}

/** "bad_type 3, decode_fail 1" (top reasons, non-zero only). */
export function topReasons(r: Record<UploadFailReason, number>, n = 3): string {
  const list = UPLOAD_FAIL_REASONS.filter((k) => r[k] > 0).sort((a, b) => r[b] - r[a]).slice(0, n);
  return list.length ? list.map((k) => k + " " + r[k]).join(", ") : "none";
}
