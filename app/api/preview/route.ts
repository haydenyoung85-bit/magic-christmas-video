import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSiteConfig } from "@/lib/site-config";
import { put } from "@vercel/blob";
import { isAdmin } from "@/lib/admin";
import { logFunnelEvent } from "@/lib/funnel";
import { getRedis } from "@/lib/clients";
import { cacheKeyFor, getPreview, PREVIEW_TTL, releasePreviewCredit, reservePreviewCredit, savePreview, type PreviewCredit } from "@/lib/preview";
import { cleanText, MAX_NAME_LENGTH, MAX_NAMES } from "@/lib/prompt";
import { isEmail, MAX_PHOTO_BYTES, sniffImage } from "@/lib/validate";
import { cartoonize } from "@/lib/video/replicate";
import { downscalePhoto, renderWatermarkedPreview } from "@/lib/video/previewImage";
import { scheduleAbandoned } from "@/lib/abandon";
import { toLocale, tr } from "@/lib/locale";
import { deviceFromReq, toVariant } from "@/lib/device";
import { cleanSessionId } from "@/lib/funnel";

export const runtime = "nodejs";
export const maxDuration = 60; // cartoonize (~5-15 s) + watermark render (~1 s)

/** One automatic retry: Replicate occasionally times out or hiccups, and a buyer should never see that. */
async function cartoonizeWithRetry(url: string): Promise<string> {
  try {
    return await cartoonize(url);
  } catch (e) {
    console.error("[preview] cartoonize failed, retrying once", e);
    return await cartoonize(url);
  }
}

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
/** A failed preview never sends the visitor to blind checkout: the page shows a retry / pick-another-photo card. */
const retryable = (error: string, status = 200) => NextResponse.json({ error, retry: true }, { status });

export async function POST(req: Request) {
  const started = Date.now();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("We could not read your form. Please try again.");
  }

  const locale = toLocale(form.get("locale"));
  const LOC = locale;
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return fail(tr(LOC, "Please choose a photo first.", "Primero elige una foto.", "Primeiro escolha uma foto.", "Bitte wählen Sie zuerst ein Foto aus."));
  if (photo.size > MAX_PHOTO_BYTES) return fail(tr(LOC, "That photo is too big. Please choose one smaller than 10 MB.", "Esa foto es muy grande. Elige una de menos de 10 MB.", "Essa foto é muito grande. Escolha uma com menos de 10 MB.", "Dieses Foto ist zu groß. Bitte wählen Sie eines unter 10 MB."));
  const bytes = new Uint8Array(await photo.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return fail(tr(LOC, "That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture.", "Ese archivo no es una foto que podamos usar. Elige una foto JPG, PNG, HEIC o WebP.", "Esse arquivo não é uma foto que possamos usar. Escolha uma foto JPG, PNG, HEIC ou WebP.", "Diese Datei ist leider kein Foto, das wir verwenden können. Bitte wählen Sie ein JPG-, PNG-, HEIC- oder WebP-Bild."));

  const names = form
    .getAll("names")
    .map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_NAMES);
  if (names.length === 0) return fail(tr(LOC, "Please type at least one name.", "Escribe al menos un nombre.", "Escreva pelo menos um nome.", "Bitte geben Sie mindestens einen Namen ein."));
  const email = String(form.get("email") ?? "").trim();
  if (email && !isEmail(email)) return fail(tr(LOC, "Please check your email address. It should look like name@example.com.", "Revisa tu correo electrónico. Debe verse así: nombre@ejemplo.com.", "Confira seu e-mail. Ele deve ficar assim: nome@exemplo.com.", "Bitte prüfen Sie Ihre E-Mail-Adresse. Sie sollte so aussehen: name@beispiel.de."));
  const normEmail = email.toLowerCase();
  const admin = isAdmin(form.get("admin"));
  const sample = admin && form.get("sample") === "1";
  const sessionId = cleanSessionId(form.get("sid"));
  const device = deviceFromReq(req);
  const variant = toVariant(form.get("variant"));
  if (!admin) await logFunnelEvent("preview_requested", { ...(normEmail ? { email: normEmail } : {}), lang: locale, device, variant, ...(sessionId ? { sessionId } : {}) });
  const cfg = await getSiteConfig();
  let credit: PreviewCredit | "limited" | "skip" | null = null;

  try {
    // 1. Cache: same email + names + photo returns the preview we already made (no limit, no cost).
    const photoHash = createHash("sha256").update(bytes).digest("hex");
    const cacheHash = createHash("sha256").update(`${normEmail}|${names.join("|").toLowerCase()}|${photoHash}${tr(LOC, "", "|es", "|pt-br", "|de")}`).digest("hex");
    const redis = getRedis();
    const cachedId = await redis.get<string>(cacheKeyFor(cacheHash));
    const cached = await getPreview(cachedId);
    if (cached) return NextResponse.json({ previewId: cached.previewId, previewUrl: cached.watermarkedUrl });

    // 2. Cost guardrail: counted only after a successful generation. A failed try is released below.
    if (!admin) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
      credit = await reservePreviewCredit(ip, normEmail, cfg.settings.previewLimitPer24h);
      if (credit === "limited") {
        return retryable(tr(LOC, "You have used today's free previews on this connection. Try again on another network (Wi-Fi or mobile data) or come back tomorrow.", "Ya usaste las vistas previas gratis de hoy en esta conexión. Prueba con otra red (Wi-Fi o datos móviles) o vuelve mañana.", "Você já usou as prévias grátis de hoje nesta conexão. Tente em outra rede (Wi-Fi ou dados móveis) ou volte amanhã.", "Sie haben die kostenlosen Vorschauen für heute über diese Verbindung bereits genutzt. Versuchen Sie es in einem anderen Netz (WLAN oder mobile Daten) oder kommen Sie morgen wieder."), 429);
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
      const cartoonSrc = sample ? photoBlob.url : await cartoonizeWithRetry(photoBlob.url);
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
      await renderWatermarkedPreview({ inputPath: cartoonPath, outputPath: wmPath, names, locale, watermarkText: cfg.settings.watermarkText });
      const wm = await put(`previews/${previewId}-wm.jpg`, await readFile(wmPath), {
        access: "public",
        contentType: "image/jpeg",
        addRandomSuffix: false,
      });

      // Same greeting, no watermark: the $14.99 photo-only product. Random URL suffix, never sent to the browser.
      let cleanGreetingUrl: string | undefined;
      try {
        const cgPath = path.join(dir, "clean-greeting.jpg");
        await renderWatermarkedPreview({ inputPath: cartoonPath, outputPath: cgPath, names, locale, watermark: false });
        const cg = await put(`previews/${previewId}-photo.jpg`, await readFile(cgPath), { access: "public", contentType: "image/jpeg", addRandomSuffix: true });
        cleanGreetingUrl = cg.url;
      } catch (e) {
        console.error(`[preview] clean photo render failed for ${previewId}`, e);
      }

      await savePreview({
        previewId,
        cleanCartoonUrl: clean.url,
        watermarkedUrl: wm.url,
        photoUrl: photoBlob.url,
        email,
        names,
        createdAt: Date.now(),
        locale,
        ...(cleanGreetingUrl ? { cleanGreetingUrl } : {}),
        ...(sessionId ? { sessionId } : {}),
      });
      await redis.set(cacheKeyFor(cacheHash), previewId, { ex: PREVIEW_TTL });
      if (!admin && email) await scheduleAbandoned({ email, previewId, locale });
      return NextResponse.json({ previewId, previewUrl: wm.url });
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  } catch (e) {
    console.error("preview error", e);
    // Failed generations do not use up the daily preview cap.
    await releasePreviewCredit(credit);
    if (!admin) {
      await logFunnelEvent("preview_failed", {
        ...(normEmail ? { email: normEmail } : {}),
        lang: locale,
        device,
        variant,
        ...(sessionId ? { sessionId } : {}),
        durationMs: Date.now() - started,
      });
    }
    return retryable(tr(LOC, "We could not make your preview this time. Please try again or choose another photo.", "No pudimos hacer tu vista previa esta vez. Inténtalo de nuevo o elige otra foto.", "Não deu certo desta vez. Tente de novo ou escolha outra foto.", "Diesmal hat es leider nicht geklappt. Bitte versuchen Sie es noch einmal oder wählen Sie ein anderes Foto."), 500);
  }
}
