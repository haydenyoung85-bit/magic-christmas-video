import { NextResponse } from "next/server";
import { getPreview } from "@/lib/preview";
import { ensurePreviewClip } from "@/lib/previewClip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // finalize downloads the clip + renders the watermark with ffmpeg

/**
 * Watermarked moving preview for one preview record. The previewId is an unguessable UUID
 * capability; generation is one clip per preview behind a daily cap + kill switch
 * (see lib/previewClip.ts). Only the watermarked trim URL is ever returned.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { previewId?: unknown };
  const previewId = typeof body.previewId === "string" ? body.previewId : "";
  const preview = await getPreview(previewId);
  if (!preview) return NextResponse.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const state = await ensurePreviewClip(previewId);
  return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
}
