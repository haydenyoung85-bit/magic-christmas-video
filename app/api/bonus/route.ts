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
  const es = parent.locale === "es";

  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return fail(es ? "Primero elige una foto." : "Please choose a photo first.");
  if (photo.size > MAX_PHOTO_BYTES) return fail(es ? "Esa foto es muy grande. Elige una de menos de 10 MB." : "That photo is too big. Please choose one smaller than 10 MB.");
  const bytes = new Uint8Array(await photo.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return fail(es ? "Ese archivo no es una foto que podamos usar." : "That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture.");
  const names = form.getAll("names").map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH)).filter(Boolean).slice(0, MAX_NAMES);
  if (names.length === 0) return fail(es ? "Escribe al menos un nombre." : "Please type at least one name.");
  const message = cleanText(String(form.get("message") ?? ""));
  if (message.length > MAX_MESSAGE_LENGTH) return fail(es ? "Tu mensaje es muy largo." : `Please keep your message under ${MAX_MESSAGE_LENGTH} letters.`);

  // Atomically use the credit: only one second video per purchase.
  if (!(await consumeBonus(parentId, token))) {
    return fail(es ? "Este segundo video ya fue usado." : "This second video has already been used.", 409);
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
    return NextResponse.json({ url: `/processing/${id}${es ? "?lang=es" : ""}` });
  } catch (e) {
    console.error("bonus redeem failed", e);
    const cur = await getOrder(parent.id);
    if (cur?.bonusOrderId === id) await update(parent.id, { bonusOrderId: undefined });
    await restoreBonus(parentId, token).catch(() => {});
    return fail(es ? "Algo salió mal. Inténtalo de nuevo en un momento." : "Something went wrong on our side. Please try again in a moment.", 500);
  }
}
