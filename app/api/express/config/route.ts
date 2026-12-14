import { NextResponse } from "next/server";
import { publishableKey } from "@/lib/express";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lets the buy screen know whether on-site express wallets can mount. Null = hosted checkout only. */
export async function GET() {
  return NextResponse.json({ publishableKey: publishableKey() }, { headers: { "Cache-Control": "no-store" } });
}
