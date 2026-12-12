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

/** Prices in cents. Video $39.99, photo-only $14.99, +$19.99 second video (bundle $59.98), photo->video upgrade $25.00. */
export const PRICE = {
  video: 3999,
  bundleAddOn: 1999,
  photo: 1499,
  upgrade: 2500,
} as const;
export const usd = (cents: number) => (cents / 100).toFixed(2);
