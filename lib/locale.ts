export type Locale = "en" | "es" | "pt-br" | "de";
export const LOCALES: Locale[] = ["en", "es", "pt-br", "de"];
export function toLocale(v: unknown): Locale {
  if (v === "es") return "es";
  if (v === "pt-br" || v === "pt" || v === "pt-BR") return "pt-br";
  if (v === "de" || v === "de-DE" || v === "de-de") return "de";
  return "en";
}
const PREFIX: Record<Locale, string> = { en: "", es: "/es", "pt-br": "/pt-br", de: "/de" };
/** Prefix a path with /es or /pt-br. */
export function localePath(locale: Locale, p: string): string {
  const pre = PREFIX[locale];
  if (!pre) return p;
  return p === "/" ? pre : pre + p;
}
/** Locale from a pathname (/es..., /pt-br...) or null when the path has no language prefix. */
export function localeFromPath(pathname: string): Locale | null {
  if (pathname === "/es" || pathname.startsWith("/es/")) return "es";
  if (pathname === "/pt-br" || pathname.startsWith("/pt-br/")) return "pt-br";
  if (pathname === "/de" || pathname.startsWith("/de/")) return "de";
  return null;
}
/** "?lang=es" style query for pages without a language prefix (processing, cancel). */
export const qLang = (l?: Locale | null) => (!l || l === "en" ? "" : "?lang=" + l);
export const aLang = (l?: Locale | null) => (!l || l === "en" ? "" : "&lang=" + l);
/** Pick the string for a locale. German is the optional 5th argument and falls back to English when omitted. */
export function tr<T>(l: Locale | undefined | null, en: T, es: T, pt: T, de?: T): T {
  return l === "es" ? es : l === "pt-br" ? pt : l === "de" ? (de ?? en) : en;
}
/** HTML lang / hrefLang value. */
export const htmlLang = (l: Locale) => (l === "pt-br" ? "pt-BR" : l === "de" ? "de-DE" : l);

/** USD prices in cents, EN/US (cut 2026-12-14). Video $13.50, photo-only $8.00, +$6.75 second video (bundle $20.25), photo->video upgrade $5.50. Live prices come from site config; this is the fallback table. */
export const PRICE = {
  video: 1350,
  bundleAddOn: 675,
  photo: 800,
  upgrade: 550,
} as const;
/** USD prices in cents, ES (unchanged by the US cut). Video $39.99, photo-only $14.99, +$19.99 second video, upgrade $25.00. */
export const PRICE_ES = {
  video: 3999,
  bundleAddOn: 1999,
  photo: 1499,
  upgrade: 2500,
} as const;
/** BRL prices in centavos (/pt-br). Video R$ 99,90, photo R$ 49,90, +R$ 49,90 second video (bundle R$ 149,80), upgrade R$ 50,00. */
export const PRICE_BRL = {
  video: 9990,
  bundleAddOn: 4990,
  photo: 4990,
  upgrade: 5000,
} as const;
/** EUR prices in cents (/de). Video 34,90 € (anchor 69,90 €), photo 17,90 €, 2nd video +17,45 € (half price), photo->video upgrade 17,00 €. */
export const PRICE_EUR = {
  video: 3490,
  bundleAddOn: 1745,
  photo: 1790,
  upgrade: 1700,
} as const;
/** The crossed-out "regular" price shown next to the /de video price. Display only: never charged. */
export const ANCHOR_EUR = 6990;
export type Currency = "usd" | "brl" | "eur";
export const currencyFor = (l?: Locale | null): Currency => (l === "pt-br" ? "brl" : l === "de" ? "eur" : "usd");
export const pricesFor = (l?: Locale | null) => (l === "pt-br" ? PRICE_BRL : l === "de" ? PRICE_EUR : l === "es" ? PRICE_ES : PRICE);
/** "$39.99", "R$ 99,90" or "34,90 €". */
export function money(cents: number, currency: Currency): string {
  if (currency === "eur") return (cents / 100).toFixed(2).replace(".", ",") + "\u00A0€";
  return currency === "brl" ? "R$ " + (cents / 100).toFixed(2).replace(".", ",") : "$" + (cents / 100).toFixed(2);
}
export const moneyFor = (l: Locale | undefined | null, cents: number) => money(cents, currencyFor(l));
/** Stripe Checkout locale. */
export const stripeLocale = (l?: Locale | null): "es" | "pt-BR" | "de" | undefined => (l === "es" ? "es" : l === "pt-br" ? "pt-BR" : l === "de" ? "de" : undefined);
export const usd = (cents: number) => (cents / 100).toFixed(2);
