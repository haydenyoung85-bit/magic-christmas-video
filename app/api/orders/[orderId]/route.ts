import { NextResponse } from "next/server";
import { advanceOrder } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { orderId: string } }) {
  const order = await advanceOrder(params.orderId);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // Public view only: no email, names, message or photo.
  return NextResponse.json(
    {
      status: order.status,
      ...(order.status === "ready" ? { downloadUrl: `/api/orders/${order.id}/download` } : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
