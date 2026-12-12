import { getPreview } from "@/lib/preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The watermarked preview image, for the reminder email. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const p = await getPreview(params.id).catch(() => null);
  if (!p?.watermarkedUrl) return new Response("Not found", { status: 404 });
  const upstream = await fetch(p.watermarkedUrl);
  if (!upstream.ok || !upstream.body) return new Response("Unavailable", { status: 502 });
  return new Response(upstream.body, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" },
  });
}
