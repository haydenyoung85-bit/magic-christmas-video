import { NextResponse } from "next/server";
import { getRedis } from "@/lib/clients";
import { CLIENT_FUNNEL_EVENTS, chicagoDate, cleanSessionId, logFunnelEvent, toUploadFailReason, type ClientFunnelEvent } from "@/lib/funnel";
import { toLocale } from "@/lib/locale";
import { deviceFromReq, toVariant } from "@/lib/device";
import { maybeSweepPix } from "@/lib/pix";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Link-preview crawlers, ad reviewers and headless browsers are not visitors: never count them. */
const BOT_RE = /facebookexternalhit|facebot|meta-externalagent|meta-webindexer|bot\b|crawler|spider|slurp|headless|lighthouse|pingdom|python-requests|curl\/|wget|go-http|node-fetch|axios|scanner|bingpreview|whatsapp|telegram|discord|skype|embedly|vkshare|adsbot|mediapartners|apis-google|ahrefs|semrush|mj12/i;

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") || "";
  if (!ua || BOT_RE.test(ua)) return NextResponse.json({ ok: true, ignored: true });

  let event: unknown;
  let lang: unknown;
  let variant: unknown;
  let orderId: unknown;
  let reason: unknown;
  let inapp = false;
  let body0: Record<string, unknown> = {};
  try {
    const text = await req.text();
    if (text.length > 1000) return NextResponse.json({ ok: false }, { status: 400 });
    const body = JSON.parse(text) as { inapp?: unknown; event?: unknown; lang?: unknown; variant?: unknown; orderId?: unknown; reason?: unknown; sid?: unknown; durationMs?: unknown };
    body0 = body as Record<string, unknown>;
    inapp = body?.inapp === true;
    event = body?.event;
    lang = body?.lang;
    variant = body?.variant;
    orderId = body?.orderId;
    reason = body?.reason;
    body0.sid = body?.sid;
    body0.durationMs = body?.durationMs;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (event === "js_error") {
    try {
      const rec = JSON.stringify({ ts: Date.now(), msg: String(body0.msg ?? "").slice(0, 200), page: String(body0.page ?? "").slice(0, 80), ua: ua.slice(0, 180) });
      const redis = getRedis();
      await redis.lpush("funnel:jserr", rec);
      await redis.ltrim("funnel:jserr", 0, 99);
      await redis.hincrby("funnel:day:" + chicagoDate(), "js_error", 1);
    } catch {
      // ignore
    }
    return NextResponse.json({ ok: true });
  }
  if (typeof event !== "string" || !(CLIENT_FUNNEL_EVENTS as readonly string[]).includes(event)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  await logFunnelEvent(event as ClientFunnelEvent, {
    lang: toLocale(lang),
    inapp,
    device: deviceFromReq(req),
    variant: toVariant(variant),
    ...(event === "upload_fail" ? { reason: toUploadFailReason(reason) } : {}),
    ...(typeof orderId === "string" && /^[0-9a-f-]{36}$/.test(orderId) ? { orderId } : {}),
    ...(cleanSessionId(body0.sid) ? { sessionId: cleanSessionId(body0.sid) } : {}),
    ...(typeof body0.durationMs === "number" ? { durationMs: body0.durationMs } : {}),
  });
  // Lightweight abandoned-Pix check piggybacks on real traffic (throttled to once per few minutes).
  await maybeSweepPix().catch(() => {});
  return NextResponse.json({ ok: true });
}
