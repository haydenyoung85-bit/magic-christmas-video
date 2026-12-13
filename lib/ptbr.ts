import { money } from "./locale";

/** /pt-br only. Pix is offered at 10% off (checked separately from card, which keeps the regular price). */
export type Pay = "pix" | "card";
export const toPay = (v: unknown): Pay => (v === "pix" ? "pix" : "card");

/** BRL centavos with the Pix 10% discount. Bundle: R$ 89,91 + R$ 44,91 = R$ 134,82. */
export const PRICE_BRL_PIX = { video: 8991, bundleAddOn: 4491, photo: 4491, upgrade: 4500 } as const;
export const PIX_DISCOUNT_TAG = "10pct";

/** Brazil's IOF on cross-border Pix. The customer's bank adds it on top of the Checkout total (Stripe default "never"). */
export const IOF_RATE = 0.035;
export const pixIof = (cents: number) => Math.round(cents * IOF_RATE);

export type PtProduct = "video" | "photo" | "upgrade";
const REG = { video: 9990, bundleAddOn: 4990, photo: 4990, upgrade: 5000 } as const;

/** What the customer is charged on Checkout (cents), the IOF their bank adds on Pix, and the Pix total. */
export function ptQuote(product: PtProduct, bundle: boolean, pay: Pay) {
  const P = pay === "pix" ? PRICE_BRL_PIX : REG;
  const cents = product === "photo" ? P.photo : product === "upgrade" ? P.upgrade : P.video + (bundle ? P.bundleAddOn : 0);
  const iof = pay === "pix" ? pixIof(cents) : 0;
  return { cents, iof, total: cents + iof, label: money(cents, "brl"), iofLabel: money(iof, "brl"), totalLabel: money(cents + iof, "brl") };
}

export const PT_TRUST = ["Prévia grátis", "Pagamento seguro Stripe", "Pix", "Pronto hoje à noite", "Foto usada só para criar o vídeo"] as const;
