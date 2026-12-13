import { NextResponse } from "next/server";
import { getLimiter, getStripe } from "@/lib/clients";
import { logFunnelEvent } from "@/lib/funnel";
import { getOrder, saveOrder, type Order } from "@/lib/orders";
import { siteUrl } from "@/lib/env";
import { createCheckoutSession } from "@/lib/stripeCheckout";
import { toPay } from "@/lib/ptbr";
import { getSiteConfig } from "@/lib/site-config";
import { priceTable } from "@/lib/site-config-shared";
import { currencyFor, stripeLocale, toLocale, tr } from "@/lib/locale";

export const runtime = "nodejs";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** $25.00 upgrade: animate the photo-only order's exact cartoon into the full video ($39.99 total). */
export async function POST(req: Request) {
  try {
    const limiter = getLimiter();
    if (limiter) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
      const { success } = await limiter.limit(ip);
      if (!success) return fail("Please wait a few minutes and try again.", 429);
    }
    const body = (await req.json().catch(() => ({}))) as { orderId?: unknown; pay?: unknown };
    const photo = await getOrder(String(body.orderId ?? ""));
    if (!photo || photo.product !== "photo" || photo.status !== "ready") return fail("This upgrade is not available.", 404);
    const LOC = toLocale(photo.locale);
    const isPt = LOC === "pt-br";
    const pay = isPt ? toPay(body.pay) : undefined;
    const cfg = await getSiteConfig();
    const PRICE = priceTable(cfg, LOC, isPt && pay === "pix" ? "pix" : "card");
    const PIX_DISCOUNT_TAG = cfg.prices.pixDiscountPct + "pct";
    const ptMeta = isPt ? { payMethod: pay!, ...(pay === "pix" ? { pixDiscount: PIX_DISCOUNT_TAG } : {}), ...(photo.whatsapp ? { whatsapp: photo.whatsapp } : {}) } : {};
    const currency = currencyFor(LOC);
    if (photo.upgradedTo) return NextResponse.json({ url: `/processing/${photo.upgradedTo}${tr(LOC, "", "?lang=es", "?lang=pt-br", "?lang=de")}` });

    const id = crypto.randomUUID();
    const order: Order = {
      id,
      status: "awaiting_payment",
      photoUrl: photo.photoUrl,
      // Reuse the exact clean cartoon: no re-cartoonizing; the video adds the greeting itself.
      ...(photo.cartoonUrl ? { cartoonUrl: photo.cartoonUrl } : {}),
      ...(photo.previewId ? { previewId: photo.previewId } : {}),
      names: photo.names,
      message: photo.message,
      email: photo.email,
      locale: photo.locale,
      product: "video",
      amountCents: PRICE.upgrade,
      currency,
      ...(isPt ? { payMethod: pay!, ...(photo.whatsapp ? { whatsapp: photo.whatsapp } : {}) } : {}),
      upgradeOf: photo.id,
      createdAt: Date.now(),
    };
    await saveOrder(order);

    const base = siteUrl(req);
    const session = await createCheckoutSession({
      mode: "payment",
      branding_settings: { display_name: "Magic Christmas Video" },
      ...(photo.email ? { customer_email: photo.email } : {}),
      client_reference_id: id,
      metadata: { orderId: id, product: "upgrade", upgradeOf: photo.id, locale: LOC, app: "magic-christmas-video", market: LOC, lang: LOC, currency, ...ptMeta },
      payment_intent_data: { metadata: { orderId: id, product: "upgrade", app: "magic-christmas-video", market: LOC, lang: LOC, currency, ...ptMeta } },
      ...(stripeLocale(LOC) ? { locale: stripeLocale(LOC) } : {}),
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: PRICE.upgrade,
            product_data: { name: tr(LOC, "Upgrade to Magic Christmas Video", "Mejora a video animado de Navidad", "Upgrade para o Vídeo Mágico de Natal animado", "Upgrade auf das animierte magische Weihnachtsvideo") },
          },
        },
      ],
      success_url: `${base}/processing/${id}?paid=1${tr(LOC, "", "&lang=es", "&lang=pt-br", "&lang=de")}`,
      cancel_url: `${base}/processing/${photo.id}${tr(LOC, "", "?lang=es", "?lang=pt-br", "?lang=de")}`,
    }, LOC, pay);
    if (!session.url) throw new Error("No checkout URL");
    await logFunnelEvent("checkout_started", { email: photo.email, orderId: id, lang: photo.locale });
    return NextResponse.json({ url: session.url, value: PRICE.upgrade / 100 });
  } catch (e) {
    console.error("upgrade checkout error", e);
    return fail("Something went wrong on our side. Please try again in a moment.", 500);
  }
}
