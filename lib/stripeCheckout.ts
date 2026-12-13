import type Stripe from "stripe";
import { getStripe } from "./clients";
import type { Locale } from "./locale";
import type { Pay } from "./ptbr";

/**
 * Who pays Brazil's 3.5% IOF on cross-border Pix.
 * "never" (Stripe default): Checkout total stays as priced; the customer's bank app adds 3.5%.
 * "always": we absorb it. Set PIX_IOF=always in Vercel to absorb.
 */
const PIX_IOF: "never" | "always" = process.env.PIX_IOF === "always" ? "always" : "never";

/**
 * Creates the Checkout Session.
 * /pt-br: the customer picks in our UI.
 *   pay "pix"  -> Pix only, at the 10%-off prices (the caller passes the discounted line items)
 *   otherwise  -> card only (Apple Pay / Google Pay / Link ride on card), regular prices
 * EN/ES are untouched (Stripe's dynamic payment methods).
 */
export async function createCheckoutSession(params: Stripe.Checkout.SessionCreateParams, locale: Locale, pay?: Pay): Promise<Stripe.Checkout.Session> {
  const stripe = getStripe();
  if (locale !== "pt-br") return stripe.checkout.sessions.create(params);
  if (pay === "pix") {
    return stripe.checkout.sessions.create({
      ...params,
      allowed_payment_method_types: ["pix"],
      payment_method_options: {
        ...(params.payment_method_options ?? {}),
        pix: { expires_after_seconds: 3600, amount_includes_iof: PIX_IOF },
      },
    });
  }
  return stripe.checkout.sessions.create({ ...params, allowed_payment_method_types: ["card"] });
}
