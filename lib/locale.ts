export type Locale = "en" | "es";
export const LOCALES: Locale[] = ["en", "es"];
export function toLocale(v: unknown): Locale {
  return v === "es" ? "es" : "en";
}
/** Prefix a path with /es for Spanish. */
export function localePath(locale: Locale, p: string): string {
  if (locale !== "es") return p;
  return p === "/" ? "/es" : `/es${p}`;
}

/** Prices in cents. The base video price is fixed at $9.49. */
export const PRICE = {
  video: 949,
  bundleAddOn: 499,
  photo: 455,
  upgrade: 494,
} as const;
export const usd = (cents: number) => (cents / 100).toFixed(2);
