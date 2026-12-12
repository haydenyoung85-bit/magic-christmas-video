import { NextResponse } from "next/server";
import { advanceOrder } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // composing the gift video with ffmpeg can take a while

export async function GET(_req: Request, { params }: { params: { orderId: string } }) {
  const order = await advanceOrder(params.orderId);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // Public view only: no email, message or photo. First names are returned only so the
  // loading screen can say "Writing Merry Christmas, <name>…" (the order id is an unguessable UUID).
  return NextResponse.json(
    {
      status: order.status,
      names: Array.isArray(order.names) ? order.names : [],
      ...(order.status === "ready" ? { downloadUrl: `/api/orders/${order.id}/download` } : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
