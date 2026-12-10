import { requireEnv } from "./env";

export const MIN_PRICE_CENTS = 1499;

/** Where the buyer goes to pay. Gumroad passes unknown query params through to the sale as url_params. */
export function gumroadCheckoutUrl(orderId: string, email: string): string {
  const u = new URL(requireEnv("GUMROAD_PRODUCT_URL"));
  u.searchParams.set("wanted", "true");
  u.searchParams.set("order_id", orderId);
  u.searchParams.set("email", email);
  return u.toString();
}

function permalinkFromUrl(): string | null {
  try {
    return new URL(process.env.GUMROAD_PRODUCT_URL || "").pathname.split("/").filter(Boolean).pop() ?? null;
  } catch {
    return null;
  }
}

export interface VerifiedSale {
  saleId: string;
  orderId: string | null;
  email: string;
}

const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

function findOrderId(sale: Record<string, unknown>): string | null {
  const urlParams = asRecord(sale.url_params);
  if (typeof urlParams.order_id === "string") return urlParams.order_id;
  const cf = sale.custom_fields;
  if (Array.isArray(cf)) {
    for (const f of cf) {
      const s = typeof f === "string" ? f : JSON.stringify(f);
      const m = s.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
      if (m) return m[0];
    }
  } else {
    const c = asRecord(cf);
    if (typeof c.order_id === "string") return c.order_id;
  }
  return null;
}

/**
 * Never trusts the ping body: asks Gumroad's API for the sale itself and checks product, refund state and price.
 * Returns null when the sale is not a valid, paid, un-refunded sale of our product.
 */
export async function verifySale(saleId: string): Promise<VerifiedSale | null> {
  if (!/^[A-Za-z0-9_=-]{4,80}$/.test(saleId)) return null;
  const token = requireEnv("GUMROAD_ACCESS_TOKEN");
  const res = await fetch(`https://api.gumroad.com/v2/sales/${encodeURIComponent(saleId)}?access_token=${encodeURIComponent(token)}`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = asRecord(await res.json().catch(() => null));
  if (json.success !== true) return null;
  const sale = asRecord(json.sale);
  if (!sale.id) return null;

  const wantId = process.env.GUMROAD_PRODUCT_ID;
  const wantLink = permalinkFromUrl();
  const productOk =
    (!!wantId && sale.product_id === wantId) ||
    (!!wantLink && sale.product_permalink === wantLink) ||
    (!!wantLink && typeof sale.short_product_id === "string" && sale.short_product_id === wantLink);
  if (!productOk) return null;

  if (sale.refunded === true || sale.chargebacked === true || sale.disputed === true) return null;
  const price = Number(sale.price);
  if (!Number.isFinite(price) || price < MIN_PRICE_CENTS) return null;

  return { saleId, orderId: findOrderId(sale), email: String(sale.email ?? "").trim().toLowerCase() };
}
