import { NextResponse } from "next/server";
import { verifyWebhook, PRICE } from "@/lib/paypal";
import { lockOnce, markPaidAndStart, unlock } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Backup trigger: if the customer closes the browser after paying, this still starts the video. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!(await verifyWebhook(req.headers, raw))) return new NextResponse("Invalid signature", { status: 400 });

  let event: any;
  try { event = JSON.parse(raw); } catch { return new NextResponse("Bad request", { status: 400 }); }
  if (event.event_type !== "PAYMENT.CAPTURE.COMPLETED") return NextResponse.json({ received: true });
  if (!(await lockOnce(`event:${event.id}`))) return NextResponse.json({ received: true, duplicate: true });

  try {
    const cap = event.resource;
    const orderId = cap?.custom_id;
    if (orderId && cap?.status === "COMPLETED" && cap?.amount?.value === PRICE && cap?.amount?.currency_code === "USD") {
      await markPaidAndStart(orderId);
    }
  } catch (e) {
    console.error("paypal webhook failed", e);
    await unlock(`event:${event.id}`);
    return new NextResponse("Retry", { status: 500 });
  }
  return NextResponse.json({ received: true });
}
