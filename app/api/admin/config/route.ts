import { NextResponse } from "next/server";
import { clientIp, isAdminRequest } from "@/lib/admin-auth";
import { getAudit, getStoredConfigFresh, resetSiteConfig, saveSiteConfig } from "@/lib/site-config";
import { DEFAULT_CONFIG, deepMerge } from "@/lib/site-config-shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isAdminRequest(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [{ merged }, audit] = await Promise.all([getStoredConfigFresh(), getAudit(50)]);
  return NextResponse.json({ config: merged, defaults: DEFAULT_CONFIG, audit });
}

/** Body: { config } (full replace), { patch } (deep-merged over current), or { action: "reset" }. */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { config?: unknown; patch?: unknown; action?: string; source?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ errors: ["Body is not valid JSON"] }, { status: 400 }); }
  const ip = clientIp(req);
  if (body.action === "reset") {
    await resetSiteConfig(ip);
    return NextResponse.json({ ok: true, config: DEFAULT_CONFIG, audit: await getAudit(50) });
  }
  let next: unknown;
  if (body.config && typeof body.config === "object") next = body.config;
  else if (body.patch && typeof body.patch === "object") next = deepMerge((await getStoredConfigFresh()).merged, body.patch);
  else return NextResponse.json({ errors: ["Send { config } or { patch }"] }, { status: 400 });
  const res = await saveSiteConfig(next, body.source ?? (body.patch ? "patch" : "save"), ip);
  if (!res.ok) return NextResponse.json({ errors: res.errors }, { status: 422 });
  return NextResponse.json({ ok: true, config: res.config, changed: res.changed, audit: await getAudit(50) });
}
