import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/clients";
import { lockOnce, markPaidAndStart, unlock } from "@/lib/orders";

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

  if (event.type !== "checkout.session.completed") return NextResponse.json({ received: true });

  // Duplicate delivery of the same event: acknowledge and do nothing.
  if (!(await lockOnce(`event:${event.id}`))) return NextResponse.json({ received: true, duplicate: true });

  try {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.orderId;
    if (orderId && session.payment_status === "paid") await markPaidAndStart(orderId);
  } catch (e) {
    console.error("webhook processing failed", e);
    await unlock(`event:${event.id}`); // let Stripe retry
    return new NextResponse("Retry", { status: 500 });
  }
  return NextResponse.json({ received: true });
}
