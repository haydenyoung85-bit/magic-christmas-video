import { getRedis, hasRedisEnv } from "./clients";
import type { Order } from "./orders";
import { toLocale, type Locale } from "./locale";
import { chicagoDate } from "./funnel";

export type RevenueSplit = { usdCents: number; brlCents: number; orders: Record<Locale, number> };
const zero = (): RevenueSplit => ({ usdCents: 0, brlCents: 0, orders: { en: 0, es: 0, "pt-br": 0 } });

/**
 * Real (Stripe-paid) revenue, split by currency. BRL is never converted or added into USD.
 * "Real" = the webhook set mcv:lock:funnel:paid:<id> (admin/test orders never get that lock).
 */
export async function getRevenue(today: string): Promise<{ today: RevenueSplit; all: RevenueSplit }> {
  const out = { today: zero(), all: zero() };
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
        if (!o || !locks[j] || o.sample) return;
        const cents = o.amountCents ?? 0;
        const brl = (o.currency ?? (o.locale === "pt-br" ? "brl" : "usd")) === "brl";
        const lang = toLocale(o.locale);
        for (const bucket of chicagoDate(new Date(o.createdAt)) === today ? [out.today, out.all] : [out.all]) {
          if (brl) bucket.brlCents += cents;
          else bucket.usdCents += cents;
          bucket.orders[lang] += 1;
        }
      });
    }
  } catch (e) {
    console.error("[revenue] could not read orders", e);
  }
  return out;
}
