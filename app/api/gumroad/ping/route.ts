import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { verifySale } from "@/lib/gumroad";
import { findAwaitingOrderByEmail, getOrder, markPaidAndStart } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sameSecret(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Gumroad "Ping" (resource: sale). The body is only a hint: the sale is re-fetched from Gumroad's API. */
export async function POST(req: Request) {
  const secret = process.env.GUMROAD_PING_SECRET;
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!secret || !sameSecret(key, secret)) return new NextResponse("Forbidden", { status: 403 });

  let saleId = "";
  try {
    const form = await req.formData();
    saleId = String(form.get("sale_id") ?? form.get("id") ?? "");
  } catch {
    return new NextResponse("Bad request", { status: 400 });
  }

  try {
    const sale = await verifySale(saleId);
    if (!sale) return new NextResponse("Sale not valid", { status: 400 });

    let orderId = sale.orderId;
    if (!orderId || !(await getOrder(orderId))) {
      orderId = sale.email ? await findAwaitingOrderByEmail(sale.email) : null;
    }
    if (!orderId) return NextResponse.json({ received: true, matched: false });
    await markPaidAndStart(orderId);
    return NextResponse.json({ received: true });
  } catch (e) {
    console.error("gumroad ping failed", e);
    return new NextResponse("Retry", { status: 500 });
  }
}
