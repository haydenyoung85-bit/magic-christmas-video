// Meta Pixel helpers (client only). Every call is safe: never throws, never blocks the page.
export const META_PIXEL_ID = "1188806110576149";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
    __mcvPixelInit?: boolean;
  }
}

/** Creates the standard fbq queue stub (same as Meta's base code) and inits the pixel once. */
export function ensurePixel(): Fbq | null {
  if (typeof window === "undefined") return null;
  try {
    if (!window.fbq) {
      const n = function (...args: unknown[]) {
        if (n.callMethod) n.callMethod(...args);
        else n.queue!.push(args);
      } as Fbq;
      n.push = n;
      n.loaded = true;
      n.version = "2.0";
      n.queue = [];
      window.fbq = n;
      if (!window._fbq) window._fbq = n;
    }
    if (!window.__mcvPixelInit) {
      window.__mcvPixelInit = true;
      window.fbq("init", (window as unknown as { __mcvPixelId?: string }).__mcvPixelId || META_PIXEL_ID);
    }
    return window.fbq;
  } catch {
    return null;
  }
}

function isAdminVisit(): boolean {
  try {
    return new URLSearchParams(window.location.search).has("admin");
  } catch {
    return false;
  }
}

export function pixelTrack(event: string, params?: Record<string, unknown>): void {
  try {
    if (isAdminVisit()) return;
    const f = ensurePixel();
    if (f) params ? f("track", event, params) : f("track", event);
  } catch {
    // ignore
  }
}

export function pixelTrackCustom(event: string, params?: Record<string, unknown>): void {
  try {
    if (isAdminVisit()) return;
    const f = ensurePixel();
    if (f) params ? f("trackCustom", event, params) : f("trackCustom", event);
  } catch {
    // ignore
  }
}

/** Purchase fires once per order id, ever, on this browser (refreshes never double-count). */
export function pixelPurchaseOnce(orderId: string, valueCents: number, language: string): void {
  try {
    if (!orderId || !(valueCents > 0)) return;
    const k = `mcv:px:purchase:${orderId}`;
    try {
      if (localStorage.getItem(k) || sessionStorage.getItem(k)) return;
      localStorage.setItem(k, "1");
      sessionStorage.setItem(k, "1");
    } catch {
      // storage blocked: still fire once for this page view
    }
    pixelTrack("Purchase", { value: Number((valueCents / 100).toFixed(2)), currency: language === "pt-br" ? "BRL" : language === "de" ? "EUR" : "USD", content_ids: [orderId], language });
  } catch {
    // ignore
  }
}
