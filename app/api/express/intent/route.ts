import { NextResponse } from "next/server";
import { cleanSessionId, logFunnelEvent } from "@/lib/funnel";
import { getLimiter, getStripe } from "@/lib/clients";
import { getPreview } from "@/lib/preview";
import { saveOrder, update, type Order } from "@/lib/orders";
import { currencyFor, toLocale, tr } from "@/lib/locale";
import { getSiteConfig } from "@/lib/site-config";
import { priceTable, toOffer } from "@/lib/site-config-shared";
import { deviceFromReq, toVariant } from "@/lib/device";
import { cleanAttrib } from "@/lib/pix";
import { scheduleAbandoned } from "@/lib/abandon";
import { normalizeWhatsapp } from "@/lib/whatsapp";
import { publishableKey } from "@/lib/express";
import { cleanText, MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH, MAX_NAMES } from "@/lib/prompt";
import { isEmail } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/**
 * On-site express wallets (Apple Pay / Google Pay / Link) via a PaymentIntent.
 * Only from the preview buy screen (preview required), card prices in every language:
 * PT-BR keeps Pix as its own inline flow; this is the card/wallet path at card prices.
 * Amount is always computed server-side from the same price table as hosted checkout.
 */
export async function POST(req: Request) {
  try {
    if (!publishableKey()) return fail("Express checkout is not configured.", 503);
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
    const product: "video" | "photo" = form.get("product") === "photo" ? "photo" : "video";
    const bundle = product === "video" && form.get("bundle") === "1";
    const preview = await getPreview(String(form.get("previewId") ?? ""));
    if (!preview) return fail(tr(locale, "Please make your free preview first.", "Primero haz tu vista previa gratis.", "Primeiro faça sua prévia grátis.", "Bitte erstellen Sie zuerst Ihre kostenlose Vorschau."));
    const names = form.getAll("names").map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH)).filter(Boolean).slice(0, MAX_NAMES);
    if (names.length === 0) return fail(tr(locale, "Please type at least one name.", "Escribe al menos un nombre.", "Escreva pelo menos um nome.", "Bitte geben Sie mindestens einen Namen ein."));
    const message = cleanText(String(form.get("message") ?? ""));
    if (message.length > MAX_MESSAGE_LENGTH) return fail("Message too long.");
    // Wallet email (from the express sheet) fills in when the form email is blank: delivery needs it.
    const email = String(form.get("email") ?? "").trim() || String(form.get("walletEmail") ?? "").trim();
    if (email && !isEmail(email)) return fail(tr(locale, "Please check your email address.", "Revisa tu correo electrónico.", "Confira seu e-mail.", "Bitte prüfen Sie Ihre E-Mail-Adresse."));
    const isPt = locale === "pt-br";
    const rawWa = isPt ? String(form.get("whatsapp") ?? "").trim() : "";
    const whatsapp = rawWa ? normalizeWhatsapp(rawWa) : null;
    const cfg = await getSiteConfig();
    const PRICE = priceTable(cfg, locale, "card");
    const currency = currencyFor(locale);
    const offer = isPt ? toOffer(form.get("offer")) : "default";
    const variant = toVariant(form.get("variant"));
    const device = deviceFromReq(req);
    const attrib = cleanAttrib(form.get("attrib"));
    const amountCents = product === "photo" ? PRICE.photo : PRICE.video + (bundle ? PRICE.bundleAddOn : 0);
    const id = crypto.randomUUID();
    const order: Order = {
      id,
      status: "awaiting_payment",
      photoUrl: preview.photoUrl,
      cartoonUrl: preview.cleanCartoonUrl,
      previewId: preview.previewId,
      names,
      message,
      email,
      locale,
      currency,
      product,
      amountCents,
      ...(isPt ? { payMethod: "card" as const, ...(whatsapp ? { whatsapp } : {}) } : {}),
      ...(product === "photo" ? { cleanPhotoUrl: preview.cleanGreetingUrl || preview.cleanCartoonUrl } : {}),
      ...(bundle ? { bundle: true, bonusToken: crypto.randomUUID() } : {}),
      device,
      variant,
      ...(offer === "start" ? { offer } : {}),
      ...(Object.keys(attrib).length ? { attrib } : {}),
      ...(cleanSessionId(form.get("sid")) ? { sessionId: cleanSessionId(form.get("sid")) } : {}),
      createdAt: Date.now(),
    };
    await saveOrder(order);
    const pi = await getStripe().paymentIntents.create({
      amount: amountCents,
      currency,
      // Wallets ride on card; Link included. No redirect methods: payment stays on this page.
      automatic_payment_methods: { enabled: true, allow_redirects: "never" },
      ...(email ? { receipt_email: email } : {}),
      description: product === "photo" ? "Magic Christmas Photo" : bundle ? "Magic Christmas Video + second video" : "Magic Christmas Video",
      metadata: { orderId: id, product, app: "magic-christmas-video", inline: "express", market: locale, lang: locale, currency, device, variant, ...(bundle ? { bundle: "1" } : {}), ...attrib },
    });
    if (!pi.client_secret) throw new Error("No client secret");
    await update(id, { expressIntentId: pi.id });
    await logFunnelEvent("checkout_started", { ...(email ? { email } : {}), orderId: id, lang: locale, device, variant, ...(order.sessionId ? { sessionId: order.sessionId } : {}) });
    if (email && !preview.email) await scheduleAbandoned({ email, previewId: preview.previewId, locale }).catch(() => {});
    return NextResponse.json({ clientSecret: pi.client_secret, orderId: id, value: amountCents / 100 }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("express intent error", e);
    return fail("Something went wrong on our side. Please try again in a moment.", 500);
  }
}
