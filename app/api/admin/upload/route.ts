import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { clientIp, isAdminRequest } from "@/lib/admin-auth";
import { logAudit } from "@/lib/site-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const OK = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/;

export async function POST(req: Request) {
  if (!isAdminRequest(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (!OK.test(file.type)) return NextResponse.json({ error: "Only JPG, PNG, WebP, GIF, MP4, WebM or MOV" }, { status: 400 });
  if (file.size > 40 * 1024 * 1024) return NextResponse.json({ error: "Max 40 MB" }, { status: 400 });
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.\-]+/g, "-").slice(-60);
  const blob = await put("site-media/" + Date.now() + "-" + safe, file, { access: "public", contentType: file.type });
  await logAudit({ at: Date.now(), action: "upload", summary: blob.url, ip: clientIp(req) });
  return NextResponse.json({ url: blob.url });
}
