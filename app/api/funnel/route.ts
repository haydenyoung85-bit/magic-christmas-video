import { NextResponse } from "next/server";
import { CLIENT_FUNNEL_EVENTS, logFunnelEvent, toUploadFailReason, type ClientFunnelEvent } from "@/lib/funnel";
import { toLocale } from "@/lib/locale";
import { deviceFromReq, toVariant } from "@/lib/device";
import { maybeSweepPix } from "@/lib/pix";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let event: unknown;
  let lang: unknown;
  let variant: unknown;
  let orderId: unknown;
  let reason: unknown;
  try {
    const text = await req.text();
    if (text.length > 1000) return NextResponse.json({ ok: false }, { status: 400 });
    const body = JSON.parse(text) as { event?: unknown; lang?: unknown; variant?: unknown; orderId?: unknown; reason?: unknown };
    event = body?.event;
    lang = body?.lang;
    variant = body?.variant;
    orderId = body?.orderId;
    reason = body?.reason;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof event !== "string" || !(CLIENT_FUNNEL_EVENTS as readonly string[]).includes(event)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  await logFunnelEvent(event as ClientFunnelEvent, {
    lang: toLocale(lang),
    device: deviceFromReq(req),
    variant: toVariant(variant),
    ...(event === "upload_fail" ? { reason: toUploadFailReason(reason) } : {}),
    ...(typeof orderId === "string" && /^[0-9a-f-]{36}$/.test(orderId) ? { orderId } : {}),
  });
  // Lightweight abandoned-Pix check piggybacks on real traffic (throttled to once per few minutes).
  await maybeSweepPix().catch(() => {});
  return NextResponse.json({ ok: true });
}
