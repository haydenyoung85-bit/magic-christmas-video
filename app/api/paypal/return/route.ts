import { NextResponse } from "next/server";
import { captureAndCheck } from "@/lib/paypal";
import { getOrder, markPaidAndStart } from "@/lib/orders";
import { siteUrl } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PayPal sends the customer back here after they approve. We capture the money, then start the video. */
export async function GET(req: Request) {
  const base = siteUrl(req);
  const url = new URL(req.url);
  const orderId = url.searchParams.get("orderId") ?? "";
  const token = url.searchParams.get("token") ?? "";
  const to = (path: string) => NextResponse.redirect(`${base}${path}`, 303);
  try {
    const order = await getOrder(orderId);
    if (!order || !order.paypalOrderId || order.paypalOrderId !== token) return to("/error");
    if (order.status !== "awaiting_payment") return to(`/processing/${orderId}?paid=1`);
    if (!(await captureAndCheck(token, orderId))) return to("/error");
    await markPaidAndStart(orderId);
    return to(`/processing/${orderId}?paid=1`);
  } catch (e) {
    console.error("paypal return error", e);
    return to("/error");
  }
}
