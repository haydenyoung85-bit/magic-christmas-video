"use client";
// Client-side photo prep for the create page: sniff the real type (also when file.type is empty, common on
// Android / Meta in-app browsers), convert iPhone HEIC/HEIF on demand (heic2any is loaded only when needed),
// then resize + compress to a small JPEG so the upload is fast and reliable on mobile data.

export type UploadFailReason = "heic_convert_fail" | "decode_fail" | "bad_type" | "too_large" | "read_fail" | "empty_file" | "other";
export const UPLOAD_FAIL_REASONS: UploadFailReason[] = ["heic_convert_fail", "decode_fail", "bad_type", "too_large", "read_fail", "empty_file", "other"];
export type PrepStage = "reading" | "heic" | "compressing" | "done";

export class PhotoPrepError extends Error {
  constructor(public reason: UploadFailReason, message?: string) {
    super(message ?? reason);
  }
}

/** Raw files above this are refused before we even try (phones rarely go past ~25 MB). */
export const MAX_RAW_BYTES = 40 * 1024 * 1024;
/** The server refuses anything above 10 MB; we aim far below that. */
const MAX_OUT_BYTES = 9.5 * 1024 * 1024;
const TARGET_BYTES = 1.5 * 1024 * 1024;
const MAX_SIDE = 1280;

type Kind = "jpg" | "png" | "webp" | "heic" | "gif" | "avif" | "bmp" | null;
const IMG_EXT = ["jpg", "jpeg", "jfif", "png", "webp", "heic", "heif", "gif", "avif", "bmp"];

function sniff(b: Uint8Array): Kind {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  const a = (s: number, e: number) => String.fromCharCode(...Array.from(b.slice(s, e)));
  if (a(0, 4) === "RIFF" && a(8, 12) === "WEBP") return "webp";
  if (a(0, 3) === "GIF") return "gif";
  if (b[0] === 0x42 && b[1] === 0x4d) return "bmp";
  if (a(4, 8) === "ftyp") {
    const brand = a(8, 12);
    if (["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1", "heif"].includes(brand)) return "heic";
    if (brand === "avif" || brand === "avis") return "avif";
  }
  return null;
}

async function decode(blob: Blob): Promise<{ src: CanvasImageSource; w: number; h: number; close: () => void }> {
  // createImageBitmap applies EXIF orientation in modern browsers ("from-image" is the default).
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" } as ImageBitmapOptions);
      return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close?.() };
    } catch {
      // fall through to <img>
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("img decode failed"));
      img.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("empty image");
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

function toJpeg(src: CanvasImageSource, w: number, h: number, maxSide: number, quality: number): Promise<Blob | null> {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.fillStyle = "#ffffff"; // transparent PNGs become white, not black
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(src, 0, 0, cw, ch);
  return new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
}

async function heicToJpeg(file: Blob): Promise<Blob> {
  const mod = await import("heic2any");
  const out = await mod.default({ blob: file, toType: "image/jpeg", quality: 0.9 });
  const b = Array.isArray(out) ? out[0] : out;
  if (!b || b.size === 0) throw new Error("heic2any returned nothing");
  return b;
}

/**
 * Turns whatever the phone gave us into a small JPEG File (max 1280 px, ~0.85 quality, aiming under 1.5 MB).
 * Throws PhotoPrepError with a short reason bucket on any failure.
 */
export async function preparePhoto(file: File, onStage: (s: PrepStage, pct: number) => void): Promise<File> {
  if (!file || file.size === 0) throw new PhotoPrepError("empty_file");
  if (file.size > MAX_RAW_BYTES) throw new PhotoPrepError("too_large");
  onStage("reading", 12);
  let head: Uint8Array;
  try {
    head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  } catch {
    throw new PhotoPrepError("read_fail");
  }
  onStage("reading", 25);
  const kind = sniff(head);
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const type = (file.type || "").toLowerCase();
  const claimsHeic = type === "image/heic" || type === "image/heif" || ext === "heic" || ext === "heif";
  if (!kind) {
    // Unknown bytes: only keep trying when the browser or name says it's an image (decoder decides).
    const claimsImage = type.startsWith("image/") || IMG_EXT.includes(ext);
    if (!claimsImage) throw new PhotoPrepError("bad_type");
  }
  let source: Blob = file;
  const isHeic = kind === "heic" || (!kind && claimsHeic);
  let decoded: Awaited<ReturnType<typeof decode>> | null = null;
  if (isHeic) {
    // Safari 17+ decodes HEIC natively; everyone else gets heic2any (loaded on demand only).
    try {
      decoded = await decode(file);
    } catch {
      decoded = null;
    }
    if (!decoded) {
      onStage("heic", 35);
      try {
        source = await heicToJpeg(file);
      } catch {
        throw new PhotoPrepError("heic_convert_fail");
      }
      onStage("heic", 65);
    }
  }
  onStage("compressing", 75);
  if (!decoded) {
    try {
      decoded = await decode(source);
    } catch {
      throw new PhotoPrepError(kind ? "decode_fail" : "bad_type");
    }
  }
  try {
    let out: Blob | null = null;
    for (const [side, q] of [[MAX_SIDE, 0.85], [MAX_SIDE, 0.75], [1024, 0.72]] as const) {
      out = await toJpeg(decoded.src, decoded.w, decoded.h, side, q);
      if (out && out.size <= TARGET_BYTES) break;
    }
    if (!out || out.size === 0) throw new PhotoPrepError("decode_fail");
    if (out.size > MAX_OUT_BYTES) throw new PhotoPrepError("too_large");
    onStage("done", 100);
    const base = (file.name || "photo").replace(/\.[^.]*$/, "").slice(0, 40) || "photo";
    return new File([out], base + ".jpg", { type: "image/jpeg" });
  } catch (e) {
    if (e instanceof PhotoPrepError) throw e;
    throw new PhotoPrepError("other");
  } finally {
    decoded.close();
  }
}
