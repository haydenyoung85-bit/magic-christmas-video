import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { getLimiter, getRedis, getStripe } from "@/lib/clients";
import { getPreview } from "@/lib/preview";
import { getOrder, saveOrder, update, type Order } from "@/lib/orders";
import { cleanSessionId, logFunnelEvent } from "@/lib/funnel";
import { getSiteConfig } from "@/lib/site-config";
import { ptCents, toOffer, IOF_RATE } from "@/lib/site-config-shared";
import { normalizeWhatsapp } from "@/lib/whatsapp";
import { cleanText, MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH, MAX_NAMES } from "@/lib/prompt";
import { isEmail } from "@/lib/validate";
import { deviceFromReq, toVariant } from "@/lib/device";
import { cleanAttrib, isCpf, pixDeadline, PIX_EXPIRES_SECONDS, PIX_PENDING, qrFrom, sendPixPending } from "@/lib/pix";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400, field?: string) => NextResponse.json({ error, ...(field ? { field } : {}) }, { status });
/** Sample photo for the admin-only no-preview test (no AI call, nothing paid). */
const SAMPLE_PHOTO = "/examples/example-2-photo.jpg";

/**
 * Inline Pix: creates a BRL Pix PaymentIntent and returns the QR + Copia e Cola code (no redirect).
 * Stripe requires billing name, email and CPF (tax_id) for Pix PaymentIntents, so the buyer types
 * exactly those three in one compact step. CPF goes to Stripe only and is never stored by us.
 */
export async function POST(req: Request) {
  try {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return fail("Não conseguimos ler o formulário. Tente de novo.");
    }
    const admin = isAdmin(form.get("admin"));
    const limiter = getLimiter();
    if (limiter && !admin) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
      const { success } = await limiter.limit(ip);
      if (!success) return fail("Você tentou algumas vezes. Espere uns 10 minutos e tente de novo.", 429);
    }

    const preview = await getPreview(String(form.get("previewId") ?? ""));
    if (!preview && !admin) return fail("Faça sua prévia grátis primeiro.", 400, "preview");
    const product: "video" | "photo" = form.get("product") === "photo" ? "photo" : "video";
    const bundle = product === "video" && form.get("bundle") === "1";
    const offer = toOffer(form.get("offer"));
    const variant = toVariant(form.get("variant"));
    const device = deviceFromReq(req);

    const names = form.getAll("names").map((n) => cleanText(String(n)).slice(0, MAX_NAME_LENGTH)).filter(Boolean).slice(0, MAX_NAMES);
    const finalNames = names.length ? names : preview?.names ?? [];
    if (finalNames.length === 0) return fail("Escreva pelo menos um nome.", 400, "names");
    const message = cleanText(String(form.get("message") ?? "")).slice(0, MAX_MESSAGE_LENGTH);

    const payerName = cleanText(String(form.get("payerName") ?? "")).slice(0, 80);
    if (payerName.split(/\s+/).filter(Boolean).length < 2) return fail("Escreva seu nome completo (nome e sobrenome).", 400, "payerName");
    const email = String(form.get("email") ?? "").trim();
    if (!isEmail(email)) return fail("Confira seu e-mail. Ex.: nome@exemplo.com", 400, "email");
    const cpf = isCpf(form.get("cpf"));
    if (!cpf) return fail("Confira seu CPF (11 números).", 400, "cpf");
    const rawWa = String(form.get("whatsapp") ?? "").trim();
    const whatsapp = rawWa ? normalizeWhatsapp(rawWa) : null;
    if (rawWa && !whatsapp) return fail("Confira seu WhatsApp. Ex.: (11) 99999-9999.", 400, "whatsapp");
    const attrib = cleanAttrib(form.get("attrib"));

    const cfg = await getSiteConfig();
    // Post-payment 2nd video: exactly half of what the parent order paid (checked server-side).
    const secondOfId = String(form.get("secondOf") ?? "");
    let secondOf: string | null = null;
    let amountCents = ptCents(cfg, product, bundle, "pix", offer);
    if (secondOfId && product === "video" && !bundle) {
      const parent = await getOrder(secondOfId);
      const parentPaid = parent && parent.status !== "awaiting_payment" ? parent.paidCents ?? parent.amountCents ?? 0 : 0;
      if (parent && parentPaid > 0 && parent.locale === "pt-br" && (parent.product ?? "video") === "video" && !parent.bundle && !parent.bonusOf && !parent.secondOf && !parent.upgradeOf) {
        secondOf = parent.id;
        amountCents = Math.round(parentPaid / 2);
      }
    }
    const absorb = cfg.prices.absorbPixIof;
    const id = crypto.randomUUID();
    const createdAt = Date.now();
    const sample = admin && (!preview || form.get("sample") === "1");
    const order: Order = {
      id,
      status: "awaiting_payment",
      photoUrl: preview?.photoUrl ?? SAMPLE_PHOTO,
      ...(preview ? { cartoonUrl: preview.cleanCartoonUrl, previewId: preview.previewId } : {}),
      names: finalNames,
      message,
      email,
      locale: "pt-br",
      currency: "brl",
      product,
      amountCents,
      payMethod: "pix",
      ...(whatsapp ? { whatsapp } : {}),
      ...(product === "photo" && preview ? { cleanPhotoUrl: preview.cleanGreetingUrl || preview.cleanCartoonUrl } : {}),
      ...(bundle ? { bundle: true, bonusToken: crypto.randomUUID() } : {}),
      ...(sample ? { sample: true } : {}),
      device,
      variant,
      offer,
      ...(secondOf ? { secondOf } : {}),
      ...(Object.keys(attrib).length ? { attrib } : {}),
      ...(cleanSessionId(form.get("sid")) ? { sessionId: cleanSessionId(form.get("sid")) } : {}),
      createdAt,
    };
    await saveOrder(order);

    let pi;
    try {
      pi = await getStripe().paymentIntents.create({
        amount: amountCents,
        currency: "brl",
        allowed_payment_method_types: ["pix"],
        confirm: true,
        payment_method_data: { type: "pix", billing_details: { name: payerName, email, tax_id: cpf } },
        payment_method_options: { pix: { expires_after_seconds: PIX_EXPIRES_SECONDS, amount_includes_iof: absorb ? "always" : "never" } },
        receipt_email: email,
        description: product === "photo" ? "Foto Mágica de Natal" : bundle ? "Vídeo Mágico de Natal + 2º vídeo" : "Vídeo Mágico de Natal",
        metadata: {
          orderId: id, app: "magic-christmas-video", inline: "1", product, locale: "pt-br", lang: "pt-br", market: "pt-br", currency: "brl",
          payMethod: "pix", offer, variant, device, ...(bundle ? { bundle: "1" } : {}), ...(sample ? { test: "1" } : {}), ...(whatsapp ? { whatsapp } : {}), ...attrib,
        },
      });
    } catch (e) {
      const err = e as { code?: string; decline_code?: string; param?: string; message?: string; raw?: { payment_intent?: { id: string; status: string } } };
      console.error("[pix] create failed", err.code, err.decline_code, err.param, err.message);
      const stale = err.raw?.payment_intent;
      if (stale && stale.status !== "canceled") await getStripe().paymentIntents.cancel(stale.id).catch(() => {});
      if (err.code === "payment_method_provider_decline") return fail("O banco recusou esses dados. Confira seu nome completo e CPF (precisam ser do titular) e tente de novo.", 402, "cpf");
      return fail("Não conseguimos gerar o Pix agora. Tente de novo ou pague no cartão.", 502);
    }
    const qr = qrFrom(pi);
    if (!qr) {
      await getStripe().paymentIntents.cancel(pi.id).catch(() => {});
      return fail("Não conseguimos gerar o Pix agora. Tente de novo ou pague no cartão.", 502);
    }
    await update(id, { pixIntentId: pi.id, pixExpiresAt: qr.expiresAt });
    if (!sample) {
      await getRedis().zadd(PIX_PENDING, { score: await pixDeadline(createdAt), member: id });
      const extra = { email, orderId: id, lang: "pt-br" as const, device, variant, ...(order.sessionId ? { sessionId: order.sessionId } : {}) };
      await logFunnelEvent("checkout_started", extra);
      await logFunnelEvent("pix_qr_shown", extra);
      // If the Facebook browser closes after the bank-app switch, the buyer still has the code + a link to the video.
      await sendPixPending(id, qr.data).catch(() => false);
    }
    const iofCents = absorb ? 0 : Math.round(amountCents * IOF_RATE);
    return NextResponse.json({ orderId: id, paymentIntentId: admin ? pi.id : undefined, amountCents, iofCents, qr }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[pix] create error", e);
    return fail("Algo deu errado do nosso lado. Tente de novo em instantes.", 500);
  }
}
