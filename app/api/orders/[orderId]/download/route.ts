import { getOrder } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { orderId: string } }) {
  const order = await getOrder(params.orderId);
  if (!order || order.status !== "ready" || !order.videoUrl) return new Response("Not found", { status: 404 });
  const upstream = await fetch(order.videoUrl);
  if (!upstream.ok || !upstream.body) return new Response("Video unavailable", { status: 502 });
  return new Response(upstream.body, {
    headers: {
      "Content-Type": "video/mp4",
      "Content-Disposition": 'attachment; filename="magic-christmas-video.mp4"',
      ...(upstream.headers.get("content-length") ? { "Content-Length": upstream.headers.get("content-length")! } : {}),
    },
  });
}
