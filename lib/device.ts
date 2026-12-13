export type Device = "android" | "ios" | "desktop";
export const DEVICES: Device[] = ["android", "ios", "desktop"];
export type Variant = "start" | "default";
export const VARIANTS: Variant[] = ["start", "default"];

/** Cheap User-Agent bucket. iPadOS Safari reports "Macintosh" + touch; we only see the UA, so that counts as desktop. */
export function deviceFromUA(ua: string | null | undefined): Device {
  const s = String(ua ?? "");
  if (/android/i.test(s)) return "android";
  if (/iphone|ipad|ipod/i.test(s)) return "ios";
  return "desktop";
}
export const deviceFromReq = (req: Request): Device => deviceFromUA(req.headers.get("user-agent"));
export const toDevice = (v: unknown): Device | null => (v === "android" || v === "ios" || v === "desktop" ? v : null);
export const toVariant = (v: unknown): Variant => (v === "start" ? "start" : "default");
