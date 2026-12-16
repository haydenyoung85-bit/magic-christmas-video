import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isAdmin } from "@/lib/admin";
import { cleanSessionId, logFunnelEvent } from "@/lib/funnel";
import { getLimiter, getStripe } from "@/lib/clients";
import { getPreview } from "@/lib/preview";
import { handlePaid, saveOrder, type Order } from "@/lib/orders";
import { markEmailPaid } from "@/lib/abandon";
import { siteUrl } from "@/lib/env";
import { createCheckoutSession } from "@/lib/stripeCheckout";
import { currencyFor, stripeLocale, toLocale, tr } from "@/lib/locale";
import { toPay } from "@/lib/ptbr";
import { getSiteConfig } from "@/lib/site-config";
import { priceTable, ptCents, toOffer } from "@/lib/site-config-shared";
import { deviceFromReq, toVariant } from "@/lib/device";
import { cleanAttrib } from "@/lib/pix";
import { scheduleAbandoned } from "@/lib/abandon";
import { normalizeWhatsapp } from "@/lib/whatsapp";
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
    const LOC = locale;
    const product: "video" | "photo" = form.get("product") === "photo" ? "photo" : "video";
    const bundle = product === "video" && form.get("bundle") === "1";

    // A free preview (if any) gives us the photo and the exact cartoon they saw, so the video matches it.
    const preview = await getPreview(String(form.get("previewId") ?? ""));
    if (product === "photo" && !preview) {
      return fail(tr(LOC, "Please make your free preview first to buy the photo.", "Primero haz tu vista previa gratis para comprar la foto.", "Primeiro faça sua prévia grátis para comprar a foto.", "Bitte erstellen Sie zuerst Ihre kostenlose Vorschau, um das Foto zu kaufen."));
    }
    const photo = form.get("photo");
    const hasPhoto = photo instanceof File && photo.size > 0;
    if (!hasPhoto && !preview) return fail(tr(LOC, "Please choose a photo first.", "Primero elige una foto.", "Primeiro escolha uma foto.", "Bitte wählen Sie zuerst ein Foto aus."));
    let bytes: Uint8Array | null = null;
    let kind: ReturnType<typeof sniffImage> = null;
    if (hasPhoto && !preview) {
      if (photo.size > MAX_PHOTO_BYTES) return fail(tr(LOC, "That photo is too big. Please choose one smaller than 10 MB.", "Esa foto es muy grande. Elige una de menos de 10 MB.", "Essa foto é muito grande. Escolha uma com menos de 10 MB.", "Dieses Foto ist zu groß. Bitte wählen Sie eines unter 10 MB."));
      bytes = new Uint8Array(await photo.arrayBuffer());
      kind = sniffImage(bytes);
      if (!kind) return fail(tr(LOC, "That file is not a photo we can use. Please choose a JPG, PNG, HEIC or WebP picture.", "Ese archivo no es una foto que podamos usar. Elige una foto JPG, PNG, HEIC o WebP.", "Esse arquivo não é uma foto que possamos usar. Escolha uma foto JPG, PNG, HEIC ou WebP.", "Diese Datei ist leider kein Foto, das wir verwenden können. Bitte wählen Sie ein JPG-, PNG-, HEIC- oder WebP-Bild."));
    }

    const names = form
      .getAll("names")
      .map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH))
      .filter(Boolean)
      .slice(0, MAX_NAMES);
    if (names.length === 0) return fail(tr(LOC, "Please type at least one name.", "Escribe al menos un nombre.", "Escreva pelo menos um nome.", "Bitte geben Sie mindestens einen Namen ein."));
    const message = cleanText(String(form.get("message") ?? ""));
    if (message.length > MAX_MESSAGE_LENGTH) return fail(tr(LOC, `Please keep your message under ${MAX_MESSAGE_LENGTH} letters.`, `Escribe un mensaje de menos de ${MAX_MESSAGE_LENGTH} letras.`, `Escreva uma mensagem com menos de ${MAX_MESSAGE_LENGTH} letras.`, `Bitte halten Sie Ihre Nachricht unter ${MAX_MESSAGE_LENGTH} Zeichen.`));
    const email = String(form.get("email") ?? "").trim();
    if (email && !isEmail(email)) return fail(tr(LOC, "Please check your email address. It should look like name@example.com.", "Revisa tu correo electrónico. Debe verse así: nombre@ejemplo.com.", "Confira seu e-mail. Ele deve ficar assim: nome@exemplo.com.", "Bitte prüfen Sie Ihre E-Mail-Adresse. Sie sollte so aussehen: name@beispiel.de."));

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

    // /pt-br only: Pix = separate 10%-off checkout; WhatsApp is optional.
    const isPt = locale === "pt-br";
    const pay = isPt ? toPay(form.get("pay")) : undefined;
    const cfg = await getSiteConfig();
    const PRICE = priceTable(cfg, locale, isPt && pay === "pix" ? "pix" : "card");
    const PIX_DISCOUNT_TAG = cfg.prices.pixDiscountPct + "pct";
    const currency = currencyFor(locale);
    const rawWa = isPt ? String(form.get("whatsapp") ?? "").trim() : "";
    const whatsapp = rawWa ? normalizeWhatsapp(rawWa) : null;
    if (rawWa && !whatsapp) return fail("Confira seu WhatsApp. Ex.: (11) 99999-9999.");
    const ptMeta = isPt ? { payMethod: pay!, ...(pay === "pix" ? { pixDiscount: PIX_DISCOUNT_TAG } : {}), ...(whatsapp ? { whatsapp } : {}) } : {};
    // /pt-br/start ad offer: its Pix price replaces the full-video Pix price (card stays regular).
    const offer = isPt ? toOffer(form.get("offer")) : "default";
    const variant = toVariant(form.get("variant"));
    const device = deviceFromReq(req);
    const attrib = cleanAttrib(form.get("attrib"));
    if (isPt && pay === "pix" && offer === "start" && product === "video") PRICE.video = ptCents(cfg, "video", false, "pix", "start");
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
      currency,
      product,
      amountCents,
      ...(isPt ? { payMethod: pay!, ...(whatsapp ? { whatsapp } : {}) } : {}),
      ...(product === "photo" && preview ? { cleanPhotoUrl: preview.cleanGreetingUrl || preview.cleanCartoonUrl } : {}),
      ...(bundle ? { bundle: true, bonusToken: crypto.randomUUID() } : {}),
      device,
      variant,
      ...(offer === "start" ? { offer } : {}),
      ...(Object.keys(attrib).length ? { attrib } : {}),
      ...(cleanSessionId(form.get("sid")) ? { sessionId: cleanSessionId(form.get("sid")) } : {}),
      createdAt: Date.now(),
    };
    await saveOrder(order);

    const langQ = tr(LOC, "", "&lang=es", "&lang=pt-br", "&lang=de");
    if (isAdmin(form.get("admin"))) {
      // &sample=1 on the admin link uses a bundled clip instead of the AI model (free pipeline test).
      if (form.get("sample") === "1") await saveOrder({ ...order, sample: true });
      await handlePaid(id);
      if (email) await markEmailPaid(email);
      return NextResponse.json({ url: `/processing/${id}?paid=1${langQ}` });
    }

    const line_items =
      product === "photo"
        ? [{ quantity: 1, price_data: { currency, unit_amount: PRICE.photo, product_data: { name: tr(LOC, "Magic Christmas Photo (no watermark)", "Foto mágica de Navidad (sin marca de agua)", "Foto Mágica de Natal (sem marca d'água)", "Magisches Weihnachtsfoto (ohne Wasserzeichen)"), description: tr(LOC, "Delivered to your email in a few minutes. One payment, no subscription. 14-day money-back guarantee.", "En tu correo en pocos minutos. Un solo pago, sin suscripción. Garantía de devolución de 14 días.", "No seu e-mail em poucos minutos. Pagamento único, sem assinatura. Garantia de 14 dias ou seu dinheiro de volta.", "In wenigen Minuten per E-Mail. Einmal zahlen, kein Abo. 14 Tage Geld-zurück-Garantie.") } } }]
        : [
            { quantity: 1, price_data: { currency, unit_amount: PRICE.video, product_data: { name: tr(LOC, "Magic Christmas Video", "Magic Christmas Video", "Vídeo Mágico de Natal", "Magisches Weihnachtsvideo"), description: tr(LOC, "Full movie with music & falling snow, delivered to your email in a few minutes. One payment, no subscription. 14-day money-back guarantee.", "Película completa con música y nieve, en tu correo en pocos minutos. Un solo pago, sin suscripción. Garantía de devolución de 14 días.", "Filme completo com música e neve caindo, no seu e-mail em poucos minutos. Pagamento único, sem assinatura. Garantia de 14 dias ou seu dinheiro de volta.", "Kompletter Film mit Musik und fallendem Schnee, in wenigen Minuten per E-Mail. Einmal zahlen, kein Abo. 14 Tage Geld-zurück-Garantie.") } } },
            ...(bundle
              ? [{ quantity: 1, price_data: { currency, unit_amount: PRICE.bundleAddOn, product_data: { name: tr(LOC, "Second Magic Christmas Video", "Segundo video de Navidad", "Segundo Vídeo Mágico de Natal", "Zweites magisches Weihnachtsvideo") } } }]
              : []),
          ];

    const base = siteUrl(req);
    // No payment_method_types: Stripe shows the dynamic payment methods enabled in the Dashboard
    // (Apple Pay, Google Pay and Link appear automatically on phones).
    const session = await createCheckoutSession({
      mode: "payment",
      branding_settings: { display_name: "Magic Christmas Video" },
      // Trust line right on Stripe's pay button area; no address/phone collection beyond email.
      billing_address_collection: "auto",
      custom_text: { submit: { message: tr(LOC, "Delivered to your email in a few minutes · 14-day money-back guarantee", "En tu correo en pocos minutos · Garantía de devolución de 14 días", "No seu e-mail em poucos minutos · Garantia de 14 dias ou seu dinheiro de volta", "In wenigen Minuten per E-Mail · 14 Tage Geld-zurück-Garantie") } },
      ...(email ? { customer_email: email } : {}),
      client_reference_id: id,
      metadata: { orderId: id, product, locale, app: "magic-christmas-video", market: locale, lang: locale, currency, device, variant, ...(offer === "start" ? { offer } : {}), ...ptMeta, ...(bundle ? { bundle: "1" } : {}), ...attrib },
      payment_intent_data: { metadata: { orderId: id, product, app: "magic-christmas-video", market: locale, lang: locale, currency, ...ptMeta } },
      ...(stripeLocale(locale) ? { locale: stripeLocale(locale) } : {}),
      line_items,
      success_url: `${base}/processing/${id}?paid=1${langQ}`,
      cancel_url: `${base}${tr(LOC, "/cancel", "/cancel?lang=es", "/cancel?lang=pt-br", "/cancel?lang=de")}`,
    }, locale, pay);
    if (!session.url) throw new Error("No checkout URL");
    await logFunnelEvent("checkout_started", { ...(email ? { email } : {}), orderId: id, lang: locale, device, variant, ...(order.sessionId ? { sessionId: order.sessionId } : {}) });
    // Email typed on the preview card (not at the first step): now the one abandoned reminder can be scheduled.
    if (email && preview && !preview.email) await scheduleAbandoned({ email, previewId: preview.previewId, locale }).catch((e) => console.error("[checkout] abandoned schedule failed", e));
    return NextResponse.json({ url: session.url, value: amountCents / 100 });
  } catch (e) {
    console.error("checkout error", e);
    return fail("Something went wrong on our side. Please try again in a moment.", 500);
  }
}

