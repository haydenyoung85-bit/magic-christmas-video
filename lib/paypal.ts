import { requireEnv } from "./env";

export const PRICE = "14.99";
export const CURRENCY = "USD";

const base = () =>
  process.env.PAYPAL_ENV === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";

async function accessToken(): Promise<string> {
  const auth = Buffer.from(`${requireEnv("PAYPAL_CLIENT_ID")}:${requireEnv("PAYPAL_CLIENT_SECRET")}`).toString("base64");
  const res = await fetch(`${base()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`PayPal auth failed (${res.status})`);
  return ((await res.json()) as { access_token: string }).access_token;
}

async function api(path: string, init: RequestInit & { requestId?: string } = {}) {
  const token = await accessToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
  if (init.requestId) headers["PayPal-Request-Id"] = init.requestId;
  const res = await fetch(`${base()}${path}`, { ...init, headers, cache: "no-store" });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not json */ }
  return { ok: res.ok, status: res.status, json };
}

/** Creates a $14.99 order and returns the PayPal approval link. Card payment without a PayPal account is offered on that page. */
export async function createPayPalOrder(opts: { orderId: string; returnUrl: string; cancelUrl: string }) {
  const r = await api("/v2/checkout/orders", {
    method: "POST",
    requestId: `create-${opts.orderId}`,
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: opts.orderId,
          custom_id: opts.orderId,
          description: "Magic Christmas Video",
          amount: { currency_code: CURRENCY, value: PRICE },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "Magic Christmas Video",
            landing_page: "GUEST_CHECKOUT",
            user_action: "PAY_NOW",
            shipping_preference: "NO_SHIPPING",
            return_url: opts.returnUrl,
            cancel_url: opts.cancelUrl,
          },
        },
      },
    }),
  });
  if (!r.ok) throw new Error(`PayPal create failed (${r.status}): ${JSON.stringify(r.json).slice(0, 300)}`);
  const link = (r.json.links as { rel: string; href: string }[] | undefined)?.find(
    (l) => l.rel === "payer-action" || l.rel === "approve",
  );
  if (!r.json.id || !link) throw new Error("PayPal returned no approval link");
  return { paypalOrderId: r.json.id as string, approveUrl: link.href };
}

/** Captures an approved order. Safe to call twice: returns true if the order is (now) fully paid with the right amount. */
export async function captureAndCheck(paypalOrderId: string, orderId: string): Promise<boolean> {
  let r = await api(`/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
    method: "POST",
    requestId: `capture-${orderId}`,
    body: "{}",
  });
  if (!r.ok) {
    // Already captured (e.g. customer refreshed): just read the order.
    r = await api(`/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`);
    if (!r.ok) return false;
  }
  const pu = r.json?.purchase_units?.[0];
  const cap = pu?.payments?.captures?.[0];
  return (
    r.json?.status === "COMPLETED" &&
    cap?.status === "COMPLETED" &&
    cap?.amount?.value === PRICE &&
    cap?.amount?.currency_code === CURRENCY &&
    (pu?.custom_id ?? pu?.reference_id) === orderId
  );
}

/** Asks PayPal to verify a webhook delivery. */
export async function verifyWebhook(headers: Headers, rawBody: string): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) return false;
  let event: unknown;
  try { event = JSON.parse(rawBody); } catch { return false; }
  const h = (n: string) => headers.get(n) ?? "";
  const r = await api("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: JSON.stringify({
      auth_algo: h("paypal-auth-algo"),
      cert_url: h("paypal-cert-url"),
      transmission_id: h("paypal-transmission-id"),
      transmission_sig: h("paypal-transmission-sig"),
      transmission_time: h("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    }),
  });
  return r.ok && r.json?.verification_status === "SUCCESS";
}
