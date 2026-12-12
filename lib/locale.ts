export type Locale = "en" | "es" | "pt-br";
export const LOCALES: Locale[] = ["en", "es", "pt-br"];
export function toLocale(v: unknown): Locale {
  if (v === "es") return "es";
  if (v === "pt-br" || v === "pt" || v === "pt-BR") return "pt-br";
  return "en";
}
const PREFIX: Record<Locale, string> = { en: "", es: "/es", "pt-br": "/pt-br" };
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
  return null;
}
/** "?lang=es" style query for pages without a language prefix (processing, cancel). */
export const qLang = (l?: Locale | null) => (!l || l === "en" ? "" : "?lang=" + l);
export const aLang = (l?: Locale | null) => (!l || l === "en" ? "" : "&lang=" + l);
/** Pick the string for a locale. */
export function tr<T>(l: Locale | undefined | null, en: T, es: T, pt: T): T {
  return l === "es" ? es : l === "pt-br" ? pt : en;
}
/** HTML lang / hrefLang value. */
export const htmlLang = (l: Locale) => (l === "pt-br" ? "pt-BR" : l);

/** USD prices in cents (EN + ES). Video $39.99, photo-only $14.99, +$19.99 second video (bundle $59.98), photo->video upgrade $25.00. */
export const PRICE = {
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
export type Currency = "usd" | "brl";
export const currencyFor = (l?: Locale | null): Currency => (l === "pt-br" ? "brl" : "usd");
export const pricesFor = (l?: Locale | null) => (l === "pt-br" ? PRICE_BRL : PRICE);
/** "$39.99" or "R$ 99,90". */
export function money(cents: number, currency: Currency): string {
  return currency === "brl" ? "R$ " + (cents / 100).toFixed(2).replace(".", ",") : "$" + (cents / 100).toFixed(2);
}
export const moneyFor = (l: Locale | undefined | null, cents: number) => money(cents, currencyFor(l));
/** Stripe Checkout locale. */
export const stripeLocale = (l?: Locale | null): "es" | "pt-BR" | undefined => (l === "es" ? "es" : l === "pt-br" ? "pt-BR" : undefined);
export const usd = (cents: number) => (cents / 100).toFixed(2);
