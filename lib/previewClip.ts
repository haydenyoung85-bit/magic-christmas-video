import { put } from "@vercel/blob";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { getRedis } from "./clients";
import { buildPrompt } from "./prompt";
import { getPreview, savePreview, type Preview } from "./preview";
import { checkSeedanceClip, startSeedanceClip } from "./video/replicate";
import { composeStoryFilm } from "./video/story";
import { logFunnelEvent } from "./funnel";

// Watermarked moving preview orchestration.
//
// Cost: one Seedance 1 Lite 5s 720p clip is ~$0.18 (on top of the ~$0.039 poster cartoon),
// so total generation is ~$0.22 per preview. Guardrails, in order:
//   1. Kill switch: MOVING_PREVIEW_ENABLED=0 (or false/off/no) stops new clip generation.
//   2. Daily cap: MOVING_PREVIEW_DAILY_CAP (default 50 clips/day ≈ $9/day max generation).
//   3. One clip per preview: start + finalize locks in Redis; refresh/poll never re-generates.
//   4. The existing 3-per-IP-per-day poster cap still gates how many previews exist at all.
//   5. On payment the clean clip is reused for the paid video — buyers never pay for a second
//      generation; the incremental $0.18 is only spent on non-buyers.
// Paid fulfillment (opts.paid) bypasses the kill switch and daily cap: it is the customer's
// paid video generation, just started through the preview pipeline so it can be reused.

export type PreviewClipState =
  | { status: "ready"; clipUrl: string }
  | { status: "pending" }
  | { status: "failed" }
  | { status: "disabled" };

const DEFAULT_DAILY_CAP = 50;

export function movingPreviewEnabled(): boolean {
  const v = (process.env.MOVING_PREVIEW_ENABLED ?? "").trim().toLowerCase();
  return !(v === "0" || v === "false" || v === "off" || v === "no");
}

function dailyCap(): number {
  const n = Number(process.env.MOVING_PREVIEW_DAILY_CAP);
  if (!Number.isFinite(n)) return DEFAULT_DAILY_CAP;
  return Math.min(500, Math.max(0, Math.floor(n)));
}

function dailyKey(): string {
  // Calendar day in Hayden's timezone, so the cap resets at local midnight.
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
  return `mcv:previewclip:daily:${day}`;
}

/** Reserve one daily clip slot. False when today's cap is already spent. */
async function reserveDailySlot(): Promise<boolean> {
  const cap = dailyCap();
  if (cap <= 0) return false;
  const redis = getRedis();
  const key = dailyKey();
  const used = await redis.incr(key);
  if (used === 1) await redis.expire(key, 60 * 60 * 48);
  if (used > cap) {
    await redis.decr(key).catch(() => {});
    return false;
  }
  return true;
}

async function releaseDailySlot(): Promise<void> {
  await getRedis().decr(dailyKey()).catch(() => {});
}

async function patchPreview(previewId: string, patch: Partial<Preview>): Promise<Preview | null> {
  const current = await getPreview(previewId);
  if (!current) return null;
  const next = { ...current, ...patch };
  await savePreview(next);
  return next;
}

/** Download the clean clip, keep our own copy for paid reuse, render + store the watermarked trim. */
async function finalizeClip(preview: Preview, cleanSourceUrl: string): Promise<PreviewClipState> {
  const redis = getRedis();
  const lockKey = `mcv:previewclip:finalize:${preview.previewId}`;
  const locked = (await redis.set(lockKey, "1", { nx: true, ex: 180 })) === "OK";
  if (!locked) return { status: "pending" };
  const dir = await mkdtemp(path.join(os.tmpdir(), `mcv-clip-${preview.previewId}-`));
  try {
    const fresh = (await getPreview(preview.previewId)) ?? preview;
    if (fresh.cleanClipUrl) return { status: "ready", clipUrl: fresh.cleanClipUrl };

    const rawPath = path.join(dir, "clean.mp4");
    const src = await fetch(cleanSourceUrl);
    if (!src.ok || !src.body) throw new Error(`Could not download preview clip (${src.status})`);
    await pipeline(Readable.fromWeb(src.body as import("node:stream/web").ReadableStream), createWriteStream(rawPath));
    const cleanBytes = await readFile(rawPath);

    // Clean copy first (random URL, server-only): paid reuse must survive a watermark render failure.
    let cleanClipUrl = fresh.cleanClipUrl;
    if (!cleanClipUrl) {
      const clean = await put(`previews/${preview.previewId}-clip-clean.mp4`, cleanBytes, {
        access: "public",
        contentType: "video/mp4",
        addRandomSuffix: true,
      });
      cleanClipUrl = clean.url;
      await patchPreview(preview.previewId, { cleanClipUrl });
    }

    await patchPreview(preview.previewId, {
      cleanClipUrl,
      clipStatus: "ready",
      clipReadyAt: Date.now(),
    });
    return { status: "ready", clipUrl: cleanClipUrl };
  } catch (e) {
    console.error(`[preview-clip] finalize failed for ${preview.previewId}`, e);
    // Keep any cleanClipUrl already saved: the poster stays as fallback, paid reuse still works.
    await patchPreview(preview.previewId, { clipStatus: "failed" }).catch(() => {});
    const startedAt = preview.clipStartedAt;
    await logFunnelEvent("clip_failed", {
      lang: preview.locale,
      ...(preview.sessionId ? { sessionId: preview.sessionId } : {}),
      ...(startedAt ? { durationMs: Date.now() - startedAt } : {}),
    });
    return { status: "failed" };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
    await redis.del(lockKey).catch(() => {});
  }
}

/**
 * Idempotently start / poll / finalize the moving preview for one preview record.
 * Safe to call on every client poll and again at payment time.
 */
/** Free preview video: title card + photo zoom, cut as the cartoon pan starts. No AI call. */
async function renderStoryPreview(preview: Preview): Promise<string | null | "pending"> {
  const fresh = (await getPreview(preview.previewId)) ?? preview;
  if (fresh.watermarkedClipUrl) return fresh.watermarkedClipUrl;
  if (!fresh.photoUrl || !fresh.cleanCartoonUrl) return null;
  const redis = getRedis();
  const lockKey = `mcv:storyprev:${preview.previewId}`;
  const locked = (await redis.set(lockKey, "1", { nx: true, ex: 90 })) === "OK";
  if (!locked) return "pending";
  const dir = await mkdtemp(path.join(os.tmpdir(), `mcv-story-${preview.previewId}-`));
  const t0 = Date.now();
  try {
    const again = await getPreview(preview.previewId);
    if (again?.watermarkedClipUrl) return again.watermarkedClipUrl;
    const photoPath = path.join(dir, "photo.jpg");
    const cartoonPath = path.join(dir, "cartoon.jpg");
    const photoRes = await fetch(fresh.photoUrl);
    const cartoonRes = await fetch(fresh.cleanCartoonUrl);
    if (!photoRes.ok || !photoRes.body || !cartoonRes.ok || !cartoonRes.body) throw new Error("could not download stills");
    await pipeline(Readable.fromWeb(photoRes.body as import("node:stream/web").ReadableStream), createWriteStream(photoPath));
    await pipeline(Readable.fromWeb(cartoonRes.body as import("node:stream/web").ReadableStream), createWriteStream(cartoonPath));
    const out = path.join(dir, "opening.mp4");
    await composeStoryFilm({
      inputPath: cartoonPath,
      photoPath,
      cartoonPath,
      outputPath: out,
      names: fresh.names,
      message: "",
      locale: fresh.locale,
      preview: true,
    });
    const blob = await put(`previews/${preview.previewId}-story.mp4`, await readFile(out), {
      access: "public",
      contentType: "video/mp4",
      addRandomSuffix: false,
    });
    await patchPreview(preview.previewId, { watermarkedClipUrl: blob.url });
    await logFunnelEvent("clip_ready", {
      lang: fresh.locale,
      ...(fresh.sessionId ? { sessionId: fresh.sessionId } : {}),
      durationMs: Date.now() - t0,
    });
    return blob.url;
  } catch (e) {
    console.error(`[preview-clip] story preview failed for ${preview.previewId}`, e);
    await logFunnelEvent("clip_failed", {
      lang: fresh.locale,
      ...(fresh.sessionId ? { sessionId: fresh.sessionId } : {}),
      durationMs: Date.now() - t0,
    });
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
    await redis.del(lockKey).catch(() => {});
  }
}

/** Start or poll the single AI clip used by the paid film. Never returns that clean file to a free visitor. */
async function progressCleanClip(preview: Preview, opts?: { paid?: boolean }): Promise<PreviewClipState> {
  if (preview.cleanClipUrl) return { status: "ready", clipUrl: preview.cleanClipUrl };
  if (preview.clipStatus === "failed") return { status: "failed" };
  if (preview.clipJobId) {
    let result;
    try {
      result = await checkSeedanceClip(preview.clipJobId);
    } catch (e) {
      console.error(`[preview-clip] check failed for ${preview.previewId}`, e);
      return { status: "pending" };
    }
    if (result.status === "processing") return { status: "pending" };
    if (result.status === "failed" || !result.videoUrl) {
      await patchPreview(preview.previewId, { clipStatus: "failed" }).catch(() => {});
      await logFunnelEvent("clip_failed", {
        lang: preview.locale,
        ...(preview.sessionId ? { sessionId: preview.sessionId } : {}),
        ...(preview.clipStartedAt ? { durationMs: Date.now() - preview.clipStartedAt } : {}),
      });
      return { status: "failed" };
    }
    return finalizeClip(preview, result.videoUrl);
  }
  if (!opts?.paid && !movingPreviewEnabled()) return { status: "disabled" };
  const redis = getRedis();
  const lockKey = `mcv:previewclip:start:${preview.previewId}`;
  const locked = (await redis.set(lockKey, "1", { nx: true, ex: 90 })) === "OK";
  if (!locked) return { status: "pending" };
  let reserved = false;
  try {
    const fresh = await getPreview(preview.previewId);
    if (!fresh) return { status: "failed" };
    if (fresh.cleanClipUrl) return { status: "ready", clipUrl: fresh.cleanClipUrl };
    if (fresh.clipJobId || fresh.clipStatus === "failed") return { status: "pending" };
    if (!opts?.paid) {
      reserved = await reserveDailySlot();
      if (!reserved) return { status: "disabled" };
    }
    const jobId = await startSeedanceClip(fresh.cleanCartoonUrl, buildPrompt({ names: fresh.names }));
    await patchPreview(preview.previewId, { clipStatus: "pending", clipJobId: jobId, clipStartedAt: Date.now() });
    return { status: "pending" };
  } catch (e) {
    console.error(`[preview-clip] start failed for ${preview.previewId}`, e);
    if (reserved) await releaseDailySlot();
    return { status: "failed" };
  } finally {
    await redis.del(lockKey).catch(() => {});
  }
}

export async function ensurePreviewClip(previewId: string, opts?: { paid?: boolean }): Promise<PreviewClipState> {
  const preview = await getPreview(previewId);
  if (!preview) return { status: "failed" };
  if (opts?.paid) return progressCleanClip(preview, { paid: true });

  // Keep the existing single AI clip warming for paid reuse, then show only the watermarked opening.
  if (!preview.cleanClipUrl && preview.clipStatus !== "failed" && !preview.clipJobId) {
    await progressCleanClip(preview).catch((e) => console.error("[preview-clip] background start", e));
  }
  if (preview.watermarkedClipUrl) return { status: "ready", clipUrl: preview.watermarkedClipUrl };
  const story = await renderStoryPreview(preview);
  if (story === "pending") return { status: "pending" };
  if (story) return { status: "ready", clipUrl: story };
  return { status: "failed" };
}
