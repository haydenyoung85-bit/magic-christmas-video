import { getRedis, hasRedisEnv } from "./clients";
import type { Order } from "./orders";
import { toLocale, type Locale } from "./locale";
import { chicagoDate } from "./funnel";

export type RevenueSplit = { usdCents: number; brlCents: number; eurCents: number; orders: Record<Locale, number>; pixOrders: number };
const zero = (): RevenueSplit => ({ usdCents: 0, brlCents: 0, eurCents: 0, orders: { en: 0, es: 0, "pt-br": 0, de: 0 }, pixOrders: 0 });
export type WaOrder = { id: string; names: string; whatsapp: string; status: string; product: string; createdAt: number; cents: number };

/**
 * Real (Stripe-paid) revenue, split by currency. BRL is never converted or added into USD.
 * "Real" = the webhook set mcv:lock:funnel:paid:<id> (admin/test orders never get that lock).
 */
export async function getRevenue(today: string): Promise<{ today: RevenueSplit; all: RevenueSplit; wa: WaOrder[] }> {
  const out = { today: zero(), all: zero(), wa: [] as WaOrder[] };
  if (!hasRedisEnv()) return out;
  try {
    const redis = getRedis();
    const keys: string[] = [];
    let cursor: string | number = 0;
    do {
      const [next, batch]: [string | number, string[]] = await redis.scan(cursor, { match: "mcv:order:*", count: 500 });
      keys.push(...batch);
      cursor = next;
    } while (String(cursor) !== "0" && keys.length < 5000);
    for (let i = 0; i < keys.length; i += 200) {
      const chunk = keys.slice(i, i + 200);
      const ids = chunk.map((k) => k.slice("mcv:order:".length));
      const [orders, locks] = await Promise.all([
        redis.mget<(Order | null)[]>(...chunk),
        redis.mget<(string | null)[]>(...ids.map((id) => `mcv:lock:funnel:paid:${id}`)),
      ]);
      orders.forEach((o, j) => {
        if (!o) return;
        if (o.locale === "pt-br" && o.whatsapp && !o.sample && (locks[j] || o.status !== "awaiting_payment")) {
          out.wa.push({ id: o.id, names: (o.names ?? []).join(", "), whatsapp: o.whatsapp, status: o.status, product: o.product ?? "video", createdAt: o.createdAt, cents: o.paidCents ?? o.amountCents ?? 0 });
        }
        if (!locks[j] || o.sample) return;
        // Stripe's real amount_total (set by the webhook) first; falls back to the order amount.
        const cents = o.paidCents ?? o.amountCents ?? 0;
        const cur = o.currency ?? (o.locale === "pt-br" ? "brl" : o.locale === "de" ? "eur" : "usd");
        const lang = toLocale(o.locale);
        for (const bucket of chicagoDate(new Date(o.createdAt)) === today ? [out.today, out.all] : [out.all]) {
          if (cur === "brl") bucket.brlCents += cents;
          else if (cur === "eur") bucket.eurCents += cents;
          else bucket.usdCents += cents;
          bucket.orders[lang] += 1;
          if (o.payMethod === "pix") bucket.pixOrders += 1;
        }
      });
    }
    out.wa.sort((a, b) => b.createdAt - a.createdAt);
    out.wa = out.wa.slice(0, 40);
  } catch (e) {
    console.error("[revenue] could not read orders", e);
  }
  return out;
}
