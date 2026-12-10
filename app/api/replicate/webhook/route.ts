import { NextResponse } from "next/server";
import { advanceOrder } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // composing the gift video with ffmpeg can take a while

// The payload is never trusted: it only nudges us to re-check the provider for this order.
export async function POST(req: Request) {
  const orderId = new URL(req.url).searchParams.get("orderId");
  if (orderId) await advanceOrder(orderId).catch(() => null);
  return NextResponse.json({ ok: true });
}
