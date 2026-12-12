import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isAdmin } from "@/lib/admin";
import { logFunnelEvent } from "@/lib/funnel";
import { getLimiter, getStripe } from "@/lib/clients";
import { getPreview } from "@/lib/preview";
import { handlePaid, saveOrder, type Order } from "@/lib/orders";
import { markEmailPaid } from "@/lib/abandon";
import { siteUrl } from "@/lib/env";
import { PRICE, toLocale } from "@/lib/locale";
import { cleanText, MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH, MAX_NAMES } from "@/lib/prompt";
import { isEmail, MAX_PHOTO_BYTES, MIME_FOR, sniffImage } from "@/lib/validate";

export const runtime = "nodejs";
export const maxDuration = 60; // cartoonizing the photo (step 1) takes ~5-15 s before the video starts

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  try {
    const limiter = getLimiter();
    if (limiter) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
      const { success } = await limiter.limit(ip);
      if (!success) return fail("You have tried a few times already. Please wait about 10 minutes and try again.", 429);
    }

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return fail("We could not read your form. Please try again.");
    }
    const locale = toLocale(form.get("locale"));
    const es = locale === "es";
    const product: "video" | "photo" = form.get("product") === "photo" ? "photo" : "video";
    const bundle = product === "video" && form.get("bundle") === "1";

    // A free preview (if any) gives us the photo and the exact cartoon they saw, so the video matches it.
    const preview = await getPreview(String(form.get("previewId") ?? ""));
    if (product === "photo" && !preview) {
      return fail(es ? "Primero haz tu vista previa gratis para comprar la foto." : "Please make your free preview first to buy the photo.");
    }
    const photo = form.get("photo");
    const hasPhoto = photo instanceof File && photo.size > 0;
    if (!hasPhoto && !preview) return fail(es ? "Primero elige una foto." : "Please choose a photo first.");
    let bytes: Uint8Array | null = null;
    let kind: ReturnType<typeof sniffImage> = null;
    if (hasPhoto && !preview) {
      if (photo.size > MAX_PHOTO_BYTES) return fail(es ? "Esa foto es muy grande. Elige una de menos de 10 MB." : "That photo is too big. Please choose one smaller than 10 MB.");
      bytes = new Uint8Array(await photo.arrayBuffer());
      kind = sniffImage(bytes);
      if (!kind) return fail(es ? "Ese archivo no es una foto que podamos usar. Elige una foto JPG, PNG, HEIC o WebP." : "That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture.");
    }

    const names = form
      .getAll("names")
      .map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH))
      .filter(Boolean)
      .slice(0, MAX_NAMES);
    if (names.length === 0) return fail(es ? "Escribe al menos un nombre." : "Please type at least one name.");
    const message = cleanText(String(form.get("message") ?? ""));
    if (message.length > MAX_MESSAGE_LENGTH) return fail(es ? `Escribe un mensaje de menos de ${MAX_MESSAGE_LENGTH} letras.` : `Please keep your message under ${MAX_MESSAGE_LENGTH} letters.`);
    const email = String(form.get("email") ?? "").trim();
    if (!isEmail(email)) return fail(es ? "Revisa tu correo electrónico. Debe verse así: nombre@ejemplo.com." : "Please check your email address. It should look like name@example.com.");

    const id = crypto.randomUUID();
    let photoUrl = preview?.photoUrl ?? "";
    if (!photoUrl && bytes && kind) {
      const blob = await put(`photos/${id}.${kind}`, new Blob([bytes as BlobPart], { type: MIME_FOR[kind] }), {
        access: "public",
        contentType: MIME_FOR[kind],
        addRandomSuffix: true,
      });
      photoUrl = blob.url;
    }

    const amountCents = product === "photo" ? PRICE.photo : PRICE.video + (bundle ? PRICE.bundleAddOn : 0);
    const order: Order = {
      id,
      status: "awaiting_payment",
      photoUrl,
      ...(preview ? { cartoonUrl: preview.cleanCartoonUrl, previewId: preview.previewId } : {}),
      names,
      message,
      email,
      locale,
      product,
      amountCents,
      ...(product === "photo" && preview ? { cleanPhotoUrl: preview.cleanGreetingUrl || preview.cleanCartoonUrl } : {}),
      ...(bundle ? { bundle: true, bonusToken: crypto.randomUUID() } : {}),
      createdAt: Date.now(),
    };
    await saveOrder(order);

    const langQ = es ? "&lang=es" : "";
    if (isAdmin(form.get("admin"))) {
      // &sample=1 on the admin link uses a bundled clip instead of the AI model (free pipeline test).
      if (form.get("sample") === "1") await saveOrder({ ...order, sample: true });
      await handlePaid(id);
      await markEmailPaid(email);
      return NextResponse.json({ url: `/processing/${id}?paid=1${langQ}` });
    }

    const line_items =
      product === "photo"
        ? [{ quantity: 1, price_data: { currency: "usd", unit_amount: PRICE.photo, product_data: { name: es ? "Foto mágica de Navidad (sin marca de agua)" : "Magic Christmas Photo (no watermark)" } } }]
        : [
            { quantity: 1, price_data: { currency: "usd", unit_amount: PRICE.video, product_data: { name: "Magic Christmas Video" } } },
            ...(bundle
              ? [{ quantity: 1, price_data: { currency: "usd", unit_amount: PRICE.bundleAddOn, product_data: { name: es ? "Segundo video de Navidad" : "Second Magic Christmas Video" } } }]
              : []),
          ];

    const base = siteUrl(req);
    // No payment_method_types: Stripe shows the dynamic payment methods enabled in the Dashboard
    // (Apple Pay, Google Pay and Link appear automatically on phones).
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      branding_settings: { display_name: "Magic Christmas Video" },
      customer_email: email,
      client_reference_id: id,
      metadata: { orderId: id, product, locale, ...(bundle ? { bundle: "1" } : {}) },
      ...(es ? { locale: "es" as const } : {}),
      line_items,
      success_url: `${base}/processing/${id}?paid=1${langQ}`,
      cancel_url: `${base}${es ? "/cancel?lang=es" : "/cancel"}`,
    });
    if (!session.url) throw new Error("No checkout URL");
    await logFunnelEvent("checkout_started", { email, orderId: id, lang: locale });
    return NextResponse.json({ url: session.url, value: amountCents / 100 });
  } catch (e) {
    console.error("checkout error", e);
    return fail("Something went wrong on our side. Please try again in a moment.", 500);
  }
}

