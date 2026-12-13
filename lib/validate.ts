export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const ALLOWED_EXT = ["jpg", "jpeg", "png", "heic", "heif", "webp"];
export const ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export type PhotoKind = "jpg" | "png" | "webp" | "heic";

/** Detect the real file type from its first bytes (not from the name or MIME the browser claims). */
export function sniffImage(b: Uint8Array): PhotoKind | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  const ascii = (s: number, e: number) => String.fromCharCode(...Array.from(b.slice(s, e)));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1", "heif"].includes(brand)) return "heic";
  }
  return null;
}

export const MIME_FOR: Record<PhotoKind, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

/** Client-side check (name/type/size only). Returns a plain-language error or null. */
export function checkPhotoClient(file: { name: string; type: string; size: number }, locale: "en" | "es" | "pt-br" | "de" = "en"): string | null {
  const es = locale === "es";
  const pt = locale === "pt-br";
  const de = locale === "de";
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const okType = ALLOWED_MIME.includes(file.type) || (file.type === "" && ALLOWED_EXT.includes(ext));
  if (!okType && !ALLOWED_EXT.includes(ext)) {
    return de ? "Diese Datei ist leider kein Foto, das wir verwenden können. Bitte wählen Sie ein JPG-, PNG-, HEIC- oder WebP-Bild." : pt ? "Esse arquivo não é uma foto que possamos usar. Escolha uma foto JPG, PNG, HEIC ou WebP." : es ? "Ese archivo no es una foto que podamos usar. Elige una foto JPG, PNG, HEIC o WebP." : "That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture.";
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return de ? "Dieses Foto ist zu groß. Bitte wählen Sie eines unter 10 MB." : pt ? "Essa foto é muito grande. Escolha uma com menos de 10 MB." : es ? "Esa foto es muy grande. Elige una de menos de 10 MB." : "That photo is too big. Please choose one smaller than 10 MB.";
  }
  if (file.size === 0) return de ? "Diese Datei scheint leer zu sein. Bitte wählen Sie ein anderes Foto." : pt ? "Esse arquivo parece vazio. Escolha outra foto." : es ? "Ese archivo parece vacío. Elige otra foto." : "That file looks empty. Please choose a different photo.";
  return null;
}

export function isEmail(s: string): boolean {
  return s.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}
