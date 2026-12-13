import { tr } from "@/lib/locale";
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { consumeBonus, getOrder, markPaidAndStart, restoreBonus, saveOrder, update, type Order } from "@/lib/orders";
import { cleanText, MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH, MAX_NAMES } from "@/lib/prompt";
import { MAX_PHOTO_BYTES, MIME_FOR, sniffImage } from "@/lib/validate";

export const runtime = "nodejs";
export const maxDuration = 60; // cartoonize (~5-15 s) happens before the animation starts

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** GET: is this second-video credit still available? (used by /create?bonus=...) */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const parent = await getOrder(u.searchParams.get("bonus") ?? "");
  const token = u.searchParams.get("token") ?? "";
  const ok = !!parent && parent.bundle && parent.bonusToken === token && !parent.bonusOrderId && parent.status !== "awaiting_payment";
  return NextResponse.json(
    { ok, ...(parent?.bonusOrderId ? { orderId: parent.bonusOrderId } : {}) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** POST: redeem the already-paid second video with a new photo and names. No second payment. */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("We could not read your form. Please try again.");
  }
  const parentId = String(form.get("bonus") ?? "");
  const token = String(form.get("token") ?? "");
  const parent = await getOrder(parentId);
  if (!parent || !parent.bundle || parent.status === "awaiting_payment") return fail("This second video link is not valid.", 404);
  const LOC = parent.locale;

  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return fail(tr(LOC, "Please choose a photo first.", "Primero elige una foto.", "Primeiro escolha uma foto.", "Bitte wählen Sie zuerst ein Foto aus."));
  if (photo.size > MAX_PHOTO_BYTES) return fail(tr(LOC, "That photo is too big. Please choose one smaller than 10 MB.", "Esa foto es muy grande. Elige una de menos de 10 MB.", "Essa foto é muito grande. Escolha uma com menos de 10 MB.", "Dieses Foto ist zu groß. Bitte wählen Sie eines unter 10 MB."));
  const bytes = new Uint8Array(await photo.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return fail(tr(LOC, "That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture.", "Ese archivo no es una foto que podamos usar.", "Esse arquivo não é uma foto que possamos usar.", "Diese Datei ist leider kein Foto, das wir verwenden können."));
  const names = form.getAll("names").map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH)).filter(Boolean).slice(0, MAX_NAMES);
  if (names.length === 0) return fail(tr(LOC, "Please type at least one name.", "Escribe al menos un nombre.", "Escreva pelo menos um nome.", "Bitte geben Sie mindestens einen Namen ein."));
  const message = cleanText(String(form.get("message") ?? ""));
  if (message.length > MAX_MESSAGE_LENGTH) return fail(tr(LOC, `Please keep your message under ${MAX_MESSAGE_LENGTH} letters.`, "Tu mensaje es muy largo.", "Sua mensagem está muito longa.", "Ihre Nachricht ist zu lang."));

  // Atomically use the credit: only one second video per purchase.
  if (!(await consumeBonus(parentId, token))) {
    return fail(tr(LOC, "This second video has already been used.", "Este segundo video ya fue usado.", "Este segundo vídeo já foi usado.", "Dieses zweite Video wurde bereits verwendet."), 409);
  }
  const id = crypto.randomUUID();
  try {
    const blob = await put(`photos/${id}.${kind}`, new Blob([bytes as BlobPart], { type: MIME_FOR[kind] }), {
      access: "public",
      contentType: MIME_FOR[kind],
      addRandomSuffix: true,
    });
    const order: Order = {
      id,
      status: "awaiting_payment",
      photoUrl: blob.url,
      names,
      message,
      email: parent.email,
      locale: parent.locale,
      product: "video",
      amountCents: 0,
      bonusOf: parent.id,
      ...(parent.sample ? { sample: true } : {}),
      createdAt: Date.now(),
    };
    await saveOrder(order);
    await update(parent.id, { bonusOrderId: id });
    await markPaidAndStart(id);
    return NextResponse.json({ url: `/processing/${id}${tr(LOC, "", "?lang=es", "?lang=pt-br", "?lang=de")}` });
  } catch (e) {
    console.error("bonus redeem failed", e);
    const cur = await getOrder(parent.id);
    if (cur?.bonusOrderId === id) await update(parent.id, { bonusOrderId: undefined });
    await restoreBonus(parentId, token).catch(() => {});
    return fail(tr(LOC, "Something went wrong on our side. Please try again in a moment.", "Algo salió mal. Inténtalo de nuevo en un momento.", "Algo deu errado. Tente de novo daqui a pouco.", "Bei uns ist etwas schiefgelaufen. Bitte versuchen Sie es gleich noch einmal."), 500);
  }
}
