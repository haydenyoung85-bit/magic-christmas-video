import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { checkPingBody, verifySaleViaApi } from "@/lib/gumroad";
import { findAwaitingOrderByEmail, getOrder, lockOnce, markPaidAndStart } from "@/lib/orders";
import { getRedis, hasRedisEnv } from "@/lib/clients";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** 60 pings per 10 minutes per IP. */
async function rateLimited(req: Request): Promise<boolean> {
  if (!hasRedisEnv()) return false;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const k = `mcv:rl:gping:${ip}`;
  const n = await getRedis().incr(k);
  if (n === 1) await getRedis().expire(k, 600);
  return n > 60;
}

/**
 * Gumroad "Ping" (legacy seller ping, resource: sale), form-encoded POST. Works with NO API token.
 * Gumroad does not sign pings, so we require: our product, our seller (if pinned), price >= $14.99,
 * not refunded/disputed, not a test sale in production, and a matching unpaid order with the same email.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key");
  // The ?key check only applies if the request carries a key, or if GUMROAD_PING_REQUIRE_KEY=1.
  if (process.env.GUMROAD_PING_REQUIRE_KEY === "1" || key !== null) {
    const secret = process.env.GUMROAD_PING_SECRET ?? "";
    if (!secret || !safeEqual(key ?? "", secret)) return new NextResponse("Forbidden", { status: 403 });
  }
  if (await rateLimited(req)) return new NextResponse("Too many requests", { status: 429 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return new NextResponse("Bad request", { status: 400 });
  }

  try {
    let check = checkPingBody(form);
    if (!check.ok) return new NextResponse(`Rejected: ${check.reason}`, { status: 400 });
    if (process.env.GUMROAD_ACCESS_TOKEN) {
      check = await verifySaleViaApi(check.sale.saleId);
      if (!check.ok) return new NextResponse(`Rejected: ${check.reason}`, { status: 400 });
    }
    const sale = check.sale;
    const redis = hasRedisEnv() ? getRedis() : null;

    // One sale can pay for only one order.
    const usedKey = `mcv:gsale:${sale.saleId}`;
    if (redis && (await redis.get<string>(usedKey))) return NextResponse.json({ received: true, duplicate: true });

    let orderId: string | null = null;
    if (sale.orderId) {
      // An order id was passed: it must exist, be unpaid, and have the same email. No fallback.
      const o = await getOrder(sale.orderId);
      if (o && o.email.trim().toLowerCase() === sale.email) {
        if (o.status !== "awaiting_payment") return NextResponse.json({ received: true, duplicate: true });
        orderId = o.id;
      }
    } else if (sale.email) {
      orderId = await findAwaitingOrderByEmail(sale.email, TWO_HOURS_MS);
    }
    if (!orderId) return new NextResponse("No matching order", { status: 400 });

    // markPaidAndStart is itself guarded by a per-order lock, so repeats never start two jobs.
    await markPaidAndStart(orderId);
    if (redis) await redis.set(usedKey, orderId, { ex: 60 * 60 * 24 * 30 });

    if (!process.env.GUMROAD_SELLER_ID && sale.sellerId && redis && (await lockOnce("log:seller", 60 * 60 * 24 * 365))) {
      console.log(`Gumroad seller_id seen: ${sale.sellerId} (set GUMROAD_SELLER_ID to pin it)`);
    }
    return NextResponse.json({ received: true });
  } catch (e) {
    console.error("gumroad ping failed", e);
    return new NextResponse("Retry", { status: 500 });
  }
}
