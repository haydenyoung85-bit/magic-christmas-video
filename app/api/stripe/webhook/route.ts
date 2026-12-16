import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/clients";
import { getOrder, handlePaid, lockOnce, unlock, update } from "@/lib/orders";
import { markEmailPaid } from "@/lib/abandon";
import { logFunnelEvent } from "@/lib/funnel";
import { abandonPix, fulfillPixIntent } from "@/lib/pix";
import { fulfillExpressIntent } from "@/lib/express";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // cartoonizing the photo (step 1) takes ~5-15 s before the video starts

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers.get("stripe-signature");
  if (!secret || !sig) return new NextResponse("Bad request", { status: 400 });

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(raw, sig, secret);
  } catch {
    return new NextResponse("Invalid signature", { status: 400 });
  }

  // Card payments arrive as completed+paid. Pix (async) arrives as completed+unpaid, then
  // checkout.session.async_payment_succeeded once the bank confirms: both paths fulfill here (idempotent).
  // Inline Pix (PaymentIntent created by /api/pix/create, metadata.inline = "1"). Checkout's own PaymentIntents are ignored here.
  if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed" || event.type === "payment_intent.canceled") {
    const pi = event.data.object as Stripe.PaymentIntent;
    if ((pi.metadata?.inline !== "1" && pi.metadata?.inline !== "express") || pi.metadata?.app !== "magic-christmas-video" || !pi.metadata?.orderId) return NextResponse.json({ received: true });
    if (!(await lockOnce(`event:${event.id}`))) return NextResponse.json({ received: true, duplicate: true });
    try {
      if (event.type === "payment_intent.succeeded") {
        if (pi.metadata?.inline === "express") await fulfillExpressIntent(pi);
        else await fulfillPixIntent(pi);
      } else if (pi.metadata?.inline !== "express" && pi.metadata?.test !== "1") await abandonPix(pi.metadata.orderId); // expired / failed Pix: recovery flow
    } catch (e) {
      console.error("pix webhook processing failed", e);
      await unlock(`event:${event.id}`);
      return new NextResponse("Retry", { status: 500 });
    }
    return NextResponse.json({ received: true });
  }

  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") {
    return NextResponse.json({ received: true });
  }

  // Duplicate delivery of the same event: acknowledge and do nothing.
  if (!(await lockOnce(`event:${event.id}`))) return NextResponse.json({ received: true, duplicate: true });

  try {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.orderId;
    if (orderId && session.payment_status === "paid") {
      // Record what Stripe really collected (Pix orders are discounted); revenue reports use this first.
      try {
        if (typeof session.amount_total === "number") {
          const cur = await getOrder(orderId);
          const stripeEmail = session.customer_details?.email ?? session.customer_email ?? null;
          // Email is optional on our form now: when Stripe collected it, store it so delivery emails go out.
          await update(orderId, { paidCents: session.amount_total, currency: session.currency === "brl" ? "brl" : session.currency === "eur" ? "eur" : "usd", ...(!cur?.email && stripeEmail ? { email: stripeEmail } : {}) });
        }
      } catch (e) {
        console.error("[webhook] could not store paidCents", e);
      }
      await handlePaid(orderId);
      // Count each paid order once, even if Stripe sends a different event for the same order.
      try {
        if (await lockOnce(`funnel:paid:${orderId}`)) {
          const paidOrder = await getOrder(orderId);
          const extra = { email: paidOrder?.email ?? session.customer_details?.email ?? undefined, orderId, lang: paidOrder?.locale, device: paidOrder?.device ?? null, variant: paidOrder?.variant ?? null, ...(paidOrder?.sessionId ? { sessionId: paidOrder.sessionId } : {}) };
          if (paidOrder?.payMethod === "pix") await logFunnelEvent("pix_paid", extra);
          await logFunnelEvent("payment_completed", extra);
        }
      } catch (e) {
        console.error("[funnel] payment_completed log failed", e);
      }
      // Buyers never get the abandoned-preview reminder; cancel one already scheduled.
      const buyer = (await getOrder(orderId))?.email ?? session.customer_details?.email ?? session.customer_email;
      if (buyer) await markEmailPaid(buyer);
    }
  } catch (e) {
    console.error("webhook processing failed", e);
    await unlock(`event:${event.id}`); // let Stripe retry
    return new NextResponse("Retry", { status: 500 });
  }
  return NextResponse.json({ received: true });
}
