import { NextResponse } from "next/server";
import { getSiteConfig } from "@/lib/site-config";
import { publicConfig } from "@/lib/site-config-shared";
import { toLocale } from "@/lib/locale";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const c = await getSiteConfig();
  return NextResponse.json(publicConfig(c, toLocale(new URL(req.url).searchParams.get("lang"))), { headers: { "Cache-Control": "public, max-age=0, s-maxage=15" } });
}
