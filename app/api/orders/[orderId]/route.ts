import { NextResponse } from "next/server";
import { advanceOrder } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // composing the gift video with ffmpeg can take a while

export async function GET(_req: Request, { params }: { params: { orderId: string } }) {
  const order = await advanceOrder(params.orderId);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // Public view only: no email, names, message or photo. The clean video URL is never included;
  // it is only reachable through /download once the order is ready (paid).
  return NextResponse.json(
    {
      status: order.status,
      ...(order.status === "preview_ready" && order.previewUrl ? { previewUrl: order.previewUrl } : {}),
      ...(order.status === "ready" ? { downloadUrl: `/api/orders/${order.id}/download` } : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
