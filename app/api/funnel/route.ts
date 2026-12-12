import { NextResponse } from "next/server";
import { CLIENT_FUNNEL_EVENTS, logFunnelEvent, type ClientFunnelEvent } from "@/lib/funnel";
import { toLocale } from "@/lib/locale";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let event: unknown;
  let lang: unknown;
  try {
    const text = await req.text();
    if (text.length > 1000) return NextResponse.json({ ok: false }, { status: 400 });
    const body = JSON.parse(text) as { event?: unknown; lang?: unknown };
    event = body?.event;
    lang = body?.lang;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof event !== "string" || !(CLIENT_FUNNEL_EVENTS as readonly string[]).includes(event)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  await logFunnelEvent(event as ClientFunnelEvent, { lang: toLocale(lang) });
  return NextResponse.json({ ok: true });
}
