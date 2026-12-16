import type Stripe from "stripe";
import { getStripe } from "./clients";
import { getOrder, handlePaid, lockOnce, update, type Order } from "./orders";
import { markEmailPaid } from "./abandon";
import { logFunnelEvent } from "./funnel";

/** Publishable key is public by design; absent = express element stays hidden, hosted checkout unchanged. */
export function publishableKey(): string | null {
  const k = (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY || "").trim();
  return /^pk_(live|test)_/.test(k) ? k : null;
}

/** Marks an express-wallet (Apple Pay / Google Pay / Link) order paid. Idempotent, same pipeline as Checkout. */
export async function fulfillExpressIntent(pi: Stripe.PaymentIntent): Promise<void> {
  const orderId = pi.metadata?.orderId;
  if (!orderId || pi.status !== "succeeded") return;
  const cur = await getOrder(orderId);
  if (!cur) return;
  let stripeEmail = pi.receipt_email ?? null;
  if (!stripeEmail && typeof pi.latest_charge === "object" && pi.latest_charge) stripeEmail = pi.latest_charge.billing_details?.email ?? null;
  if (!stripeEmail && typeof pi.latest_charge === "string") {
    try {
      const charge = await getStripe().charges.retrieve(pi.latest_charge);
      stripeEmail = charge.billing_details?.email ?? null;
    } catch { /* email may already be on the order */ }
  }
  const currency = pi.currency === "brl" ? "brl" : pi.currency === "eur" ? "eur" : "usd";
  await update(orderId, { paidCents: pi.amount_received || pi.amount, currency, payMethod: "card", ...(!cur.email && stripeEmail ? { email: stripeEmail } : {}) });
  await handlePaid(orderId);
  if (await lockOnce(`funnel:paid:${orderId}`)) {
    const o = (await getOrder(orderId)) ?? cur;
    await logFunnelEvent("payment_completed", { email: o.email || undefined, orderId, lang: o.locale, device: o.device ?? null, variant: o.variant ?? null, ...(o.sessionId ? { sessionId: o.sessionId } : {}) });
  }
  const buyer = (await getOrder(orderId))?.email || stripeEmail;
  if (buyer) await markEmailPaid(buyer);
}

/** Processing page poll: confirm with Stripe directly if the webhook is slow. */
export async function checkExpressOrder(order: Order): Promise<Order> {
  if (order.status !== "awaiting_payment" || !order.expressIntentId) return order;
  if (!(await lockOnce(`expresspoll:${order.id}`, 2))) return order;
  try {
    const pi = await getStripe().paymentIntents.retrieve(order.expressIntentId);
    if (pi.status === "succeeded") {
      await fulfillExpressIntent(pi);
      return (await getOrder(order.id)) ?? order;
    }
  } catch (e) {
    console.error("[express] poll check failed", e);
  }
  return order;
}
