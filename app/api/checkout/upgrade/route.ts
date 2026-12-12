import { NextResponse } from "next/server";
import { getLimiter, getStripe } from "@/lib/clients";
import { logFunnelEvent } from "@/lib/funnel";
import { getOrder, saveOrder, type Order } from "@/lib/orders";
import { siteUrl } from "@/lib/env";
import { PRICE } from "@/lib/locale";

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
    const body = (await req.json().catch(() => ({}))) as { orderId?: unknown };
    const photo = await getOrder(String(body.orderId ?? ""));
    if (!photo || photo.product !== "photo" || photo.status !== "ready") return fail("This upgrade is not available.", 404);
    const es = photo.locale === "es";
    if (photo.upgradedTo) return NextResponse.json({ url: `/processing/${photo.upgradedTo}${es ? "?lang=es" : ""}` });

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
      upgradeOf: photo.id,
      createdAt: Date.now(),
    };
    await saveOrder(order);

    const base = siteUrl(req);
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      branding_settings: { display_name: "Magic Christmas Video" },
      customer_email: photo.email,
      client_reference_id: id,
      metadata: { orderId: id, product: "upgrade", upgradeOf: photo.id, locale: photo.locale ?? "en" },
      ...(es ? { locale: "es" as const } : {}),
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: PRICE.upgrade,
            product_data: { name: es ? "Mejora a video animado de Navidad" : "Upgrade to Magic Christmas Video" },
          },
        },
      ],
      success_url: `${base}/processing/${id}?paid=1${es ? "&lang=es" : ""}`,
      cancel_url: `${base}/processing/${photo.id}${es ? "?lang=es" : ""}`,
    });
    if (!session.url) throw new Error("No checkout URL");
    await logFunnelEvent("checkout_started", { email: photo.email, orderId: id, lang: photo.locale });
    return NextResponse.json({ url: session.url, value: PRICE.upgrade / 100 });
  } catch (e) {
    console.error("upgrade checkout error", e);
    return fail("Something went wrong on our side. Please try again in a moment.", 500);
  }
}
