import type Stripe from "stripe";
import { getStripe } from "./clients";
import type { Locale } from "./locale";
import type { Pay } from "./ptbr";

/**
 * Who pays Brazil's 3.5% IOF on cross-border Pix.
 * "always" (default, matches prices.absorbPixIof=true): we absorb it, the buyer pays exactly the displayed price.
 * "never": the customer's bank app adds 3.5%. Set PIX_IOF=never in Vercel to restore that.
 */
const PIX_IOF: "never" | "always" = process.env.PIX_IOF === "never" ? "never" : "always";

/**
 * Creates the Checkout Session.
 * /pt-br: the customer picks in our UI.
 *   pay "pix"  -> Pix only, at the 10%-off prices (the caller passes the discounted line items)
 *   otherwise  -> card only (Apple Pay / Google Pay / Link ride on card), regular prices
 * EN/ES are untouched (Stripe's dynamic payment methods).
 */
export async function createCheckoutSession(params: Stripe.Checkout.SessionCreateParams, locale: Locale, pay?: Pay): Promise<Stripe.Checkout.Session> {
  const stripe = getStripe();
  // /de: EUR, card only (Apple Pay / Google Pay / Link ride on card). No Pix, no local-method clutter.
  if (locale === "de") return stripe.checkout.sessions.create({ ...params, allowed_payment_method_types: ["card"] });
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
