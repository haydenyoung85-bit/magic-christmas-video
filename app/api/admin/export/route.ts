import { getRedis } from "@/lib/clients";
import { isAdminRequest } from "@/lib/admin-auth";
import type { Order } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cell = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

/** CSV of all stored orders (?type=orders) or unique buyer emails (?type=emails). */
export async function GET(req: Request) {
  if (!isAdminRequest(req)) return new Response("unauthorized", { status: 401 });
  const type = new URL(req.url).searchParams.get("type") === "emails" ? "emails" : "orders";
  const redis = getRedis();
  const keys: string[] = [];
  let cursor: string | number = 0;
  do {
    const [next, batch]: [string | number, string[]] = await redis.scan(cursor, { match: "mcv:order:*", count: 500 });
    keys.push(...batch); cursor = next;
  } while (String(cursor) !== "0" && keys.length < 20000);
  const orders: Order[] = [];
  for (let i = 0; i < keys.length; i += 100) {
    const vals = await redis.mget<(Order | null)[]>(...keys.slice(i, i + 100));
    for (const o of vals) if (o && typeof o === "object" && o.id) orders.push(o);
  }
  orders.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  let rows: unknown[][];
  if (type === "emails") {
    const seen = new Map<string, Order>();
    for (const o of orders) if (o.email && !seen.has(o.email.toLowerCase())) seen.set(o.email.toLowerCase(), o);
    rows = [["email", "language", "last_status", "last_order_at"], ...[...seen.values()].map((o) => [o.email, o.locale ?? "en", o.status, new Date(o.createdAt).toISOString()])];
  } else {
    rows = [["created_at", "id", "status", "product", "language", "currency", "amount", "paid", "pay_method", "email", "whatsapp", "names", "bundle"],
      ...orders.map((o) => [new Date(o.createdAt).toISOString(), o.id, o.status, o.product ?? "video", o.locale ?? "en", o.currency ?? "usd", ((o.amountCents ?? 0) / 100).toFixed(2), o.paidCents != null ? (o.paidCents / 100).toFixed(2) : "", o.payMethod ?? "", o.email, o.whatsapp ?? "", (o.names ?? []).join(" | "), o.bundle ? "yes" : ""])];
  }
  const csv = rows.map((r) => r.map(cell).join(",")).join("\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="mcv-' + type + '-' + new Date().toISOString().slice(0, 10) + '.csv"', "Cache-Control": "no-store" } });
}
