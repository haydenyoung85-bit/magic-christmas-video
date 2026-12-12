import { getOrder } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Video (or clean photo for photo-only orders). ?inline=1 plays/shows in the browser for sharing. */
export async function GET(req: Request, { params }: { params: { orderId: string } }) {
  const order = await getOrder(params.orderId);
  if (!order || order.status !== "ready") return new Response("Not found", { status: 404 });
  const isPhoto = order.product === "photo";
  const src = isPhoto ? order.cleanPhotoUrl || order.cartoonUrl : order.videoUrl;
  if (!src) return new Response("Not found", { status: 404 });
  const upstream = await fetch(src);
  if (!upstream.ok || !upstream.body) return new Response(isPhoto ? "Photo unavailable" : "Video unavailable", { status: 502 });
  const inline = new URL(req.url).searchParams.get("inline") === "1";
  const name = isPhoto ? "magic-christmas-photo.jpg" : "magic-christmas-video.mp4";
  return new Response(upstream.body, {
    headers: {
      "Content-Type": isPhoto ? "image/jpeg" : "video/mp4",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${name}"`,
      ...(upstream.headers.get("content-length") ? { "Content-Length": upstream.headers.get("content-length")! } : {}),
    },
  });
}
