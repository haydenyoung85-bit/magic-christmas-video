import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isAdmin } from "@/lib/admin";
import { logFunnelEvent } from "@/lib/funnel";
import { getRedis } from "@/lib/clients";
import { cacheKeyFor, getPreview, getPreviewLimiters, PREVIEW_TTL, savePreview } from "@/lib/preview";
import { cleanText, MAX_NAME_LENGTH, MAX_NAMES } from "@/lib/prompt";
import { isEmail, MAX_PHOTO_BYTES, sniffImage } from "@/lib/validate";
import { cartoonize } from "@/lib/video/replicate";
import { downscalePhoto, renderWatermarkedPreview } from "@/lib/video/previewImage";

export const runtime = "nodejs";
export const maxDuration = 60; // cartoonize (~5-15 s) + watermark render (~1 s)

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
/** Anything that stops the preview still lets the visitor go straight to checkout. */
const fallback = (error: string, status = 200) => NextResponse.json({ error, fallbackCheckout: true }, { status });

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("We could not read your form. Please try again.");
  }

  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return fail("Please choose a photo first.");
  if (photo.size > MAX_PHOTO_BYTES) return fail("That photo is too big. Please choose one smaller than 10 MB.");
  const bytes = new Uint8Array(await photo.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return fail("That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture.");

  const names = form
    .getAll("names")
    .map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_NAMES);
  if (names.length === 0) return fail("Please type at least one name.");
  const email = String(form.get("email") ?? "").trim();
  if (!isEmail(email)) return fail("Please check your email address. It should look like name@example.com.");
  const normEmail = email.toLowerCase();
  const admin = isAdmin(form.get("admin"));
  const sample = admin && form.get("sample") === "1";
  if (!admin) await logFunnelEvent("preview_requested", { email: normEmail });

  try {
    // 1. Cache: same email + names + photo returns the preview we already made (no limit, no cost).
    const photoHash = createHash("sha256").update(bytes).digest("hex");
    const cacheHash = createHash("sha256").update(`${normEmail}|${names.join("|").toLowerCase()}|${photoHash}`).digest("hex");
    const redis = getRedis();
    const cachedId = await redis.get<string>(cacheKeyFor(cacheHash));
    const cached = await getPreview(cachedId);
    if (cached) return NextResponse.json({ previewId: cached.previewId, previewUrl: cached.watermarkedUrl });

    // 2. Cost guardrail: one free preview per email and per IP per day.
    if (!admin) {
      const limiters = getPreviewLimiters();
      if (limiters) {
        const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
        const byEmail = await limiters.email.limit(normEmail);
        const byIp = byEmail.success ? await limiters.ip.limit(ip) : null;
        if (!byEmail.success || !byIp?.success) {
          return fallback("You have already made your free preview today. You can still make your full video now.", 429);
        }
      }
    }

    const previewId = crypto.randomUUID();
    const dir = await mkdtemp(path.join(os.tmpdir(), `mcv-pv-${previewId}-`));
    try {
      // 3. Downscale before sending to the model (faster, cheaper). Fall back to the original bytes.
      const srcPath = path.join(dir, `src.${kind}`);
      const smallPath = path.join(dir, "small.jpg");
      await writeFile(srcPath, bytes);
      let upload: Uint8Array = bytes;
      let uploadType = kind === "jpg" ? "image/jpeg" : `image/${kind}`;
      try {
        await downscalePhoto(srcPath, smallPath, 1024);
        upload = await readFile(smallPath);
        uploadType = "image/jpeg";
      } catch (e) {
        console.error(`[preview] downscale failed for ${previewId}, using original`, e);
      }
      const ext = uploadType === "image/jpeg" ? "jpg" : kind;
      const photoBlob = await put(`photos/preview-${previewId}.${ext}`, new Blob([upload as BlobPart], { type: uploadType }), {
        access: "public",
        contentType: uploadType,
        addRandomSuffix: true,
      });

      // 4. ONE still storybook cartoon (never a video). Admin sample tests skip the model.
      const cartoonSrc = sample ? photoBlob.url : await cartoonize(photoBlob.url);
      const res = await fetch(cartoonSrc);
      if (!res.ok) throw new Error(`Could not download cartoon (${res.status})`);
      const cartoonPath = path.join(dir, "cartoon.jpg");
      const cartoonBytes = new Uint8Array(await res.arrayBuffer());
      await writeFile(cartoonPath, cartoonBytes);
      // Replicate output links expire, so keep our own copy for the paid video later.
      const clean = await put(`previews/${previewId}-clean.jpg`, new Blob([cartoonBytes as BlobPart], { type: "image/jpeg" }), {
        access: "public",
        contentType: "image/jpeg",
        addRandomSuffix: true,
      });

      // 5. Greeting + diagonal watermark.
      const wmPath = path.join(dir, "wm.jpg");
      await renderWatermarkedPreview({ inputPath: cartoonPath, outputPath: wmPath, names });
      const wm = await put(`previews/${previewId}-wm.jpg`, await readFile(wmPath), {
        access: "public",
        contentType: "image/jpeg",
        addRandomSuffix: false,
      });

      await savePreview({
        previewId,
        cleanCartoonUrl: clean.url,
        watermarkedUrl: wm.url,
        photoUrl: photoBlob.url,
        email,
        names,
        createdAt: Date.now(),
      });
      await redis.set(cacheKeyFor(cacheHash), previewId, { ex: PREVIEW_TTL });
      return NextResponse.json({ previewId, previewUrl: wm.url });
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  } catch (e) {
    console.error("preview error", e);
    return fallback("We could not make your preview right now. You can still make your full video now.", 500);
  }
}
