"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/locale";
import { trackFunnel } from "@/components/FunnelTracker";

/**
 * On-site Apple Pay / Google Pay / Link (Stripe Express Checkout Element).
 * Renders nothing when: no publishable key configured, Stripe.js fails to load,
 * or the device/browser has no wallet available. The hosted-checkout buy button
 * below it is always the fallback, so this can never block a sale.
 */
type Props = {
  locale: Locale;
  amountCents: number;
  currency: string;
  /** Return false to stop the wallet sheet opening (e.g. missing name). */
  validate: () => boolean;
  /** Creates the order + PaymentIntent server-side. walletEmail comes from the wallet sheet. */
  createIntent: (walletEmail: string) => Promise<{ clientSecret: string; orderId: string }>;
  onError: (msg: string) => void;
};

const ERR: Record<Locale, string> = {
  en: "That payment did not go through. Please try the button below.",
  es: "Ese pago no se completó. Prueba el botón de abajo.",
  "pt-br": "Esse pagamento não foi concluído. Tente o botão abaixo.",
  de: "Diese Zahlung hat nicht geklappt. Bitte nutzen Sie den Button unten.",
};
const OR: Record<Locale, string> = { en: "or pay by card", es: "o paga con tarjeta", "pt-br": "ou pague com cartão", de: "oder mit Karte zahlen" };

let stripeJsPromise: Promise<any> | null = null;
function loadStripeJs(): Promise<any> {
  if ((window as any).Stripe) return Promise.resolve((window as any).Stripe);
  stripeJsPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://js.stripe.com/v3";
    s.onload = () => resolve((window as any).Stripe);
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return stripeJsPromise;
}

export default function ExpressCheckout({ locale, amountCents, currency, validate, createIntent, onError }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const elementsRef = useRef<any>(null);
  const stripeRef = useRef<any>(null);
  const [available, setAvailable] = useState(false);
  // Latest props for Stripe event handlers registered once.
  const propsRef = useRef({ validate, createIntent, onError, locale });
  propsRef.current = { validate, createIntent, onError, locale };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cfg = await fetch("/api/express/config").then((r) => r.json()).catch(() => ({}));
        if (!cfg.publishableKey || cancelled) return;
        const Stripe = await loadStripeJs();
        if (cancelled || !mountRef.current) return;
        const stripe = Stripe(cfg.publishableKey, { locale: locale === "pt-br" ? "pt-BR" : locale });
        stripeRef.current = stripe;
        const elements = stripe.elements({ mode: "payment", amount: amountCents, currency, paymentMethodTypes: ["card", "link"] });
        elementsRef.current = elements;
        const express = elements.create("expressCheckout", { buttonHeight: 52 });
        express.on("ready", ({ availablePaymentMethods }: any) => {
          if (!cancelled && availablePaymentMethods && Object.values(availablePaymentMethods).some(Boolean)) {
            setAvailable(true);
            trackFunnel("express_ready", locale);
          }
        });
        express.on("click", (event: any) => {
          trackFunnel("express_click", propsRef.current.locale);
          if (!propsRef.current.validate()) return; // no resolve = sheet stays closed, parent shows why
          event.resolve({ emailRequired: true });
        });
        express.on("confirm", async (event: any) => {
          trackFunnel("express_confirm", propsRef.current.locale);
          try {
            const walletEmail = event.billingDetails?.email ?? "";
            const { clientSecret, orderId } = await propsRef.current.createIntent(walletEmail);
            const langQ = locale === "en" ? "" : `&lang=${locale}`;
            const { error, paymentIntent } = await stripe.confirmPayment({
              elements,
              clientSecret,
              confirmParams: {
                return_url: `${window.location.origin}/processing/${orderId}?paid=1${langQ}`,
                ...(walletEmail ? { receipt_email: walletEmail, payment_method_data: { billing_details: { email: walletEmail, name: event.billingDetails?.name ?? undefined } } } : {}),
              },
              redirect: "if_required",
            });
            if (error) {
              trackFunnel("express_fail", propsRef.current.locale);
              event.paymentFailed({ reason: "fail", message: error.message });
              propsRef.current.onError(ERR[propsRef.current.locale]);
              return;
            }
            if (paymentIntent && (paymentIntent.status === "succeeded" || paymentIntent.status === "processing")) {
              window.location.href = `/processing/${orderId}?paid=1${langQ}`;
            }
          } catch {
            trackFunnel("express_fail", propsRef.current.locale);
            event.paymentFailed({ reason: "fail" });
            propsRef.current.onError(ERR[propsRef.current.locale]);
          }
        });
        express.on("cancel", () => trackFunnel("express_cancel", propsRef.current.locale));
        express.mount(mountRef.current);
      } catch {
        /* no express wallets: hosted button below remains */
      }
    })();
    return () => {
      cancelled = true;
    };
    // Mount once; amount updates go through elements.update below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      elementsRef.current?.update({ amount: amountCents, currency });
    } catch { /* element not ready yet; initial amount already set */ }
  }, [amountCents, currency]);

  return (
    <div data-testid="express-checkout" className={available ? "space-y-2" : "hidden"}>
      <div ref={mountRef} />
      <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-wide text-ink/50" aria-hidden>
        <span className="h-px flex-1 bg-ink/20" />
        {OR[locale]}
        <span className="h-px flex-1 bg-ink/20" />
      </p>
    </div>
  );
}
