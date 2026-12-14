import { NextResponse } from "next/server";
import { advanceOrder, bonusLink, getOrder } from "@/lib/orders";
import { pricesFor } from "@/lib/locale";
import { checkPixOrder } from "@/lib/pix";
import { checkExpressOrder } from "@/lib/express";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // composing the gift video with ffmpeg can take a while

export async function GET(_req: Request, { params }: { params: { orderId: string } }) {
  let order = await advanceOrder(params.orderId);
  // Inline Pix still open: ask Stripe directly (auto-confirm even if the webhook is slow).
  if (order && order.status === "awaiting_payment" && order.pixIntentId) order = await checkPixOrder(order);
  if (order && order.status === "awaiting_payment" && order.expressIntentId) order = await checkExpressOrder(order);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // Public view only: no email, message or photo. First names are returned only so the
  // loading screen can say "Writing Merry Christmas, <name>…" (the order id is an unguessable UUID).
  const paid = order.status !== "awaiting_payment";
  const product = order.product ?? "video";
  let upgradedTo: string | null = null;
  if (product === "photo" && order.upgradedTo) {
    const up = await getOrder(order.upgradedTo);
    if (up && up.status !== "awaiting_payment") upgradedTo = up.id;
  }
  return NextResponse.json(
    {
      status: order.status,
      names: Array.isArray(order.names) ? order.names : [],
      locale: order.locale ?? "en",
      currency: order.currency ?? (order.locale === "pt-br" ? "brl" : "usd"),
      product,
      paid,
      amountCents: paid ? order.paidCents ?? order.amountCents ?? pricesFor(order.locale).video : 0,
      ...(order.status === "ready" ? { downloadUrl: `/api/orders/${order.id}/download` } : {}),
      ...(paid ? { bonusUrl: await bonusLink(order) } : {}),
      ...(product === "photo" && order.status === "ready" ? { upgradeAvailable: !upgradedTo, upgradedTo } : {}),
      isBonus: !!order.bonusOf,
      // Post-payment add-on: 2nd video for exactly half of what this order paid (PT-BR Pix only).
      ...(paid && order.locale === "pt-br" && product === "video" && !order.bundle && !order.bonusOf && !order.secondOf && !order.upgradeOf && (order.paidCents ?? order.amountCents ?? 0) > 0
        ? { secondOfferCents: Math.round((order.paidCents ?? order.amountCents ?? 0) / 2) }
        : {}),
      ...(order.locale === "pt-br" && order.whatsapp ? { whatsapp: order.whatsapp } : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
