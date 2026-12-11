import { put } from "@vercel/blob";
import { cleanText, MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH, MAX_NAMES } from "./prompt";
import { isEmail, MAX_PHOTO_BYTES, MIME_FOR, sniffImage, type PhotoKind } from "./validate";

export interface Intake {
  bytes: Uint8Array;
  kind: PhotoKind;
  names: string[];
  message: string;
  email: string;
}

/** Validates the /create form. Returns a plain-language error or the cleaned fields. */
export async function parseIntake(form: FormData): Promise<{ error: string } | { intake: Intake }> {
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return { error: "Please choose a photo first." };
  if (photo.size > MAX_PHOTO_BYTES) return { error: "That photo is too big. Please choose one smaller than 10 MB." };
  const bytes = new Uint8Array(await photo.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { error: "That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture." };

  const names = form
    .getAll("names")
    .map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_NAMES);
  if (names.length === 0) return { error: "Please type at least one name." };
  const message = cleanText(String(form.get("message") ?? ""));
  if (message.length > MAX_MESSAGE_LENGTH) return { error: `Please keep your message under ${MAX_MESSAGE_LENGTH} letters.` };
  const email = String(form.get("email") ?? "").trim();
  if (!isEmail(email)) return { error: "Please check your email address. It should look like name@example.com." };
  return { intake: { bytes, kind, names, message, email } };
}

export async function uploadPhoto(id: string, { bytes, kind }: Intake): Promise<string> {
  const blob = await put(`photos/${id}.${kind}`, new Blob([bytes as BlobPart], { type: MIME_FOR[kind] }), {
    access: "public",
    contentType: MIME_FOR[kind],
    addRandomSuffix: true,
  });
  return blob.url;
}
