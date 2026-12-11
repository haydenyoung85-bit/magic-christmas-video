import { NextResponse } from "next/server";
import { getStripe } from "@/lib/clients";
import { isAdmin } from "@/lib/admin";
import { getOrder, markPaidAndStart } from "@/lib/orders";
import { siteUrl } from "@/lib/env";

export const runtime = "nodejs";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Starts Stripe Checkout for an existing preview order. The price is fixed here, never taken from the client. */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { orderId?: string; admin?: string } | null;
    const order = body?.orderId ? await getOrder(body.orderId) : null;
    if (!order) return fail("We could not find your preview. Please make a new one.", 404);
    if (order.status === "ready" || order.paid) {
      return NextResponse.json({ url: `/processing/${order.id}?paid=1` });
    }
    if (order.status === "failed") return fail("Sorry, this preview did not finish. Please make a new one.");

    if (isAdmin(body?.admin ?? null)) {
      // Free test unlock: same path the Stripe webhook takes.
      await markPaidAndStart(order.id);
      return NextResponse.json({ url: `/processing/${order.id}?paid=1` });
    }

    const base = siteUrl(req);
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer_email: order.email,
      client_reference_id: order.id,
      metadata: { orderId: order.id },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 1499,
            product_data: { name: "Magic Christmas Video" },
          },
        },
      ],
      success_url: `${base}/processing/${order.id}?paid=1`,
      cancel_url: `${base}/preview/${order.id}`,
    });
    if (!session.url) throw new Error("No checkout URL");
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("checkout error", e);
    return fail("Something went wrong on our side. Please try again in a moment.", 500);
  }
}
