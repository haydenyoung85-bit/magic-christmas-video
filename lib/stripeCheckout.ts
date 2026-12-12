import type Stripe from "stripe";
import { getStripe } from "./clients";
import type { Locale } from "./locale";

/**
 * Who pays Brazil's 3.5% IOF on cross-border Pix.
 * "never" (Stripe default): price stays R$ 99,90 on Checkout; the customer's bank app adds 3.5% (R$ 103,40).
 * "always": we absorb it; the customer pays exactly R$ 99,90 and we receive ~3.5% less.
 * Set PIX_IOF=always in Vercel to absorb.
 */
const PIX_IOF: "never" | "always" = process.env.PIX_IOF === "always" ? "always" : "never";

const IOF_TEXT = {
  never: "Esta é uma compra internacional. No Pix, seu banco adiciona 3,5% de IOF ao valor. Ao continuar, você aceita os termos e condições do Ebanx.",
  always: "Esta é uma compra internacional e o valor já inclui os 3,5% de IOF do Pix. Ao continuar, você aceita os termos e condições do Ebanx.",
};

/**
 * Creates the Checkout Session. /pt-br (BRL) offers card + Pix. If Stripe ever rejects Pix
 * (method turned off, account change...), it retries once without Pix so checkout never breaks.
 */
export async function createCheckoutSession(params: Stripe.Checkout.SessionCreateParams, locale: Locale): Promise<Stripe.Checkout.Session> {
  const stripe = getStripe();
  if (locale !== "pt-br") return stripe.checkout.sessions.create(params);
  try {
    return await stripe.checkout.sessions.create({
      ...params,
      // API 2026-11-18: a filter on the methods enabled in the Dashboard config (Pix is turned on there).
      allowed_payment_method_types: ["card", "pix"],
      payment_method_options: {
        ...(params.payment_method_options ?? {}),
        pix: { expires_after_seconds: 3600, amount_includes_iof: PIX_IOF },
      },
      custom_text: { ...(params.custom_text ?? {}), submit: { message: IOF_TEXT[PIX_IOF] } },
    });
  } catch (e) {
    const err = e as { type?: string; message?: string };
    if (err?.type !== "StripeInvalidRequestError") throw e;
    console.error("[checkout] Pix rejected by Stripe, falling back to card only:", err.message);
    return stripe.checkout.sessions.create(params);
  }
}
