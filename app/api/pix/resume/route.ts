import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { getPreview } from "@/lib/preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Resume link from the Pix recovery email: brings back the saved preview (watermarked) so the buyer can make a fresh Pix. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("o") ?? "";
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (order.status !== "awaiting_payment") return NextResponse.json({ paid: true, orderId: order.id });
  const preview = await getPreview(order.previewId ?? "");
  if (!preview) return NextResponse.json({ error: "expired" }, { status: 410 });
  return NextResponse.json(
    { previewId: preview.previewId, previewUrl: preview.watermarkedUrl, names: order.names ?? [], email: order.email ?? "", whatsapp: order.whatsapp ?? "" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
