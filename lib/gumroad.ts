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
  sellerId: string;
}

const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

const truthy = (v: unknown) => v === true || v === "true" || v === "1";
const lower = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** Product must match GUMROAD_PRODUCT_ID and/or the permalink in GUMROAD_PRODUCT_URL (one of them must be configured). */
function productMatches(s: Record<string, unknown>): boolean {
  const wantId = process.env.GUMROAD_PRODUCT_ID;
  const wantLink = permalinkFromUrl();
  const ids = [s.product_id].map(lower).filter(Boolean);
  const links = [s.product_permalink, s.permalink, s.short_product_id].map(lower).filter(Boolean);
  if (wantId && ids.includes(lower(wantId))) return true;
  if (wantLink && (links.includes(lower(wantLink)) || ids.includes(lower(wantLink)))) return true;
  return false;
}

/** Common checks for both the token-free ping body and the API lookup. Returns an error string or null. */
function commonProblem(s: Record<string, unknown>): string | null {
  if (!productMatches(s)) return "product mismatch";
  const seller = process.env.GUMROAD_SELLER_ID;
  if (seller && lower(s.seller_id) !== lower(seller)) return "seller mismatch";
  if (truthy(s.refunded) || truthy(s.chargebacked) || truthy(s.disputed)) {
    return "refunded or disputed";
  }
  const price = Number(s.price);
  if (!Number.isFinite(price) || price < MIN_PRICE_CENTS) return "price too low";
  const isTest = truthy(s.test);
  if (isTest && process.env.VERCEL_ENV === "production" && process.env.GUMROAD_ALLOW_TEST !== "1") return "test sale";
  return null;
}

function orderIdFrom(s: Record<string, unknown>, formOrderId?: string): string | null {
  if (formOrderId) return formOrderId;
  const up = asRecord(s.url_params);
  if (typeof up.order_id === "string" && up.order_id) return up.order_id;
  const cf = s.custom_fields;
  if (Array.isArray(cf)) {
    for (const f of cf) {
      const m = (typeof f === "string" ? f : JSON.stringify(f)).match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
      if (m) return m[0];
    }
  } else {
    const c = asRecord(cf);
    if (typeof c.order_id === "string") return c.order_id;
  }
  return null;
}

export type PingCheck = { ok: true; sale: VerifiedSale } | { ok: false; reason: string };

/**
 * Token-free check of the legacy Gumroad "Ping" (form-encoded POST). Gumroad does not sign it, so we
 * check product, seller, price, refund state and then bind it to an order (see the route).
 */
export function checkPingBody(form: FormData): PingCheck {
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const saleId = get("sale_id") || get("id");
  if (!/^[A-Za-z0-9_=-]{4,120}$/.test(saleId)) return { ok: false, reason: "missing sale_id" };
  const s: Record<string, unknown> = {};
  for (const k of ["product_id", "product_permalink", "permalink", "seller_id", "price", "refunded", "disputed", "chargebacked", "test", "email"]) s[k] = get(k);
  const problem = commonProblem(s);
  if (problem) return { ok: false, reason: problem };
  return {
    ok: true,
    sale: {
      saleId,
      orderId: orderIdFrom({}, get("url_params[order_id]") || get("order_id")),
      email: lower(get("email")),
      sellerId: get("seller_id"),
    },
  };
}

/** Optional stronger check: only used when GUMROAD_ACCESS_TOKEN is set. Re-reads the sale from Gumroad's API. */
export async function verifySaleViaApi(saleId: string): Promise<PingCheck> {
  const token = requireEnv("GUMROAD_ACCESS_TOKEN");
  const res = await fetch(`https://api.gumroad.com/v2/sales/${encodeURIComponent(saleId)}?access_token=${encodeURIComponent(token)}`, { cache: "no-store" });
  if (!res.ok) return { ok: false, reason: "api lookup failed" };
  const json = asRecord(await res.json().catch(() => null));
  const sale = asRecord(json.sale);
  if (json.success !== true || !sale.id) return { ok: false, reason: "sale not found" };
  const problem = commonProblem(sale);
  if (problem) return { ok: false, reason: problem };
  return {
    ok: true,
    sale: { saleId, orderId: orderIdFrom(sale), email: lower(sale.email), sellerId: String(sale.seller_id ?? "") },
  };
}
