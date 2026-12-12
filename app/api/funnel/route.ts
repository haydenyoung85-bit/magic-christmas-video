import { NextResponse } from "next/server";
import { CLIENT_FUNNEL_EVENTS, logFunnelEvent, type ClientFunnelEvent } from "@/lib/funnel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let event: unknown;
  try {
    const text = await req.text();
    if (text.length > 1000) return NextResponse.json({ ok: false }, { status: 400 });
    event = (JSON.parse(text) as { event?: unknown })?.event;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof event !== "string" || !(CLIENT_FUNNEL_EVENTS as readonly string[]).includes(event)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  await logFunnelEvent(event as ClientFunnelEvent);
  return NextResponse.json({ ok: true });
}
