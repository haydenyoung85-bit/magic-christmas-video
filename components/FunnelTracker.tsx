"use client";

import { useEffect } from "react";
import { localeFromPath, toLocale, type Locale } from "@/lib/locale";
import { isMetaInApp } from "@/lib/inapp";

type ClientEvent = "homepage_view" | "create_view" | "photo_uploaded" | "preview_shown" | "pix_copied" | "upload_start" | "upload_success" | "upload_fail" | "sample_used" | "pick_tap" | "engaged" | "quiz_start" | "quiz_complete" | "quiz_skip" | "buy_tap" | "preview_failed" | "express_ready" | "express_click" | "express_confirm" | "express_cancel" | "express_fail";

/** Stable id for this browser tab, attached to every funnel event. */
export function sessionId(): string {
  try {
    const cur = sessionStorage.getItem("mcv:sid");
    if (cur && /^[0-9a-f-]{16,80}$/i.test(cur)) return cur;
    const id = crypto.randomUUID();
    sessionStorage.setItem("mcv:sid", id);
    return id;
  } catch {
    return "";
  }
}

const ATTRIB_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"];
/** Keeps UTM + fbclid from the ad landing for this tab session, so checkout / Pix can carry them. */
export function captureAttrib(): void {
  try {
    const q = new URLSearchParams(window.location.search);
    const found: Record<string, string> = {};
    for (const k of ATTRIB_KEYS) { const v = q.get(k); if (v) found[k] = v.slice(0, 255); }
    if (Object.keys(found).length) sessionStorage.setItem("mcv:attrib", JSON.stringify(found));
  } catch {
    // ignore
  }
}
export function getAttrib(): string {
  try {
    return sessionStorage.getItem("mcv:attrib") || "{}";
  } catch {
    return "{}";
  }
}
/** Ad landing variant from the URL: /pt-br/start = "start". */
export function pageVariant(): "start" | "default" {
  try {
    return /\/start\/?$/.test(window.location.pathname) ? "start" : "default";
  } catch {
    return "default";
  }
}

export function isAdminVisit(): boolean {
  try {
    return new URLSearchParams(window.location.search).has("admin");
  } catch {
    return false;
  }
}

function pageLocale(): Locale {
  try {
    const p = window.location.pathname;
    return localeFromPath(p) ?? toLocale(new URLSearchParams(window.location.search).get("lang"));
  } catch {
    return "en";
  }
}

/** Fire-and-forget funnel beacon. Never throws and never affects the page. */
export function trackFunnel(event: ClientEvent, lang?: Locale, orderId?: string, reason?: string, inapp?: boolean, durationMs?: number): void {
  try {
    if (typeof window === "undefined" || isAdminVisit()) return;
    const sid = sessionId();
    const body = JSON.stringify({ event, lang: lang ?? pageLocale(), variant: pageVariant(), inapp: inapp ?? isMetaInApp(), ...(sid ? { sid } : {}), ...(orderId ? { orderId } : {}), ...(reason ? { reason } : {}), ...(typeof durationMs === "number" ? { durationMs } : {}) });
    if (navigator.sendBeacon) {
      const ok = navigator.sendBeacon("/api/funnel", new Blob([body], { type: "application/json" }));
      if (ok) return;
    }
    void fetch("/api/funnel", {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore
  }
}

/** Beacon for a client-side JS error on a funnel page (stored as a short list for debugging, never blocks anything). */
function reportJsError(msg: string): void {
  try {
    const body = JSON.stringify({ event: "js_error", msg: msg.slice(0, 200), page: window.location.pathname });
    if (navigator.sendBeacon && navigator.sendBeacon("/api/funnel", new Blob([body], { type: "application/json" }))) return;
    void fetch("/api/funnel", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
  } catch {
    // ignore
  }
}

/**
 * Logs a page view once per mount. Renders nothing.
 * The view only counts once the page is visible to a person (pages loaded in the background or prerendered by an app do not count),
 * and the first touch / scroll is logged as "engaged" so real humans can be told apart from ghost views.
 */
export default function FunnelTracker({ event, lang }: { event: "homepage_view" | "create_view"; lang?: Locale }) {
  useEffect(() => {
    captureAttrib();
    let counted = false;
    const count = () => {
      if (counted) return;
      counted = true;
      trackFunnel(event, lang);
    };
    if (document.visibilityState === "visible") count();
    const onVis = () => {
      if (document.visibilityState === "visible") count();
    };
    document.addEventListener("visibilitychange", onVis);
    let engaged = false;
    const onTouch = () => {
      if (engaged) return;
      engaged = true;
      trackFunnel("engaged", lang);
    };
    const evs = ["touchstart", "pointerdown", "scroll", "keydown"] as const;
    evs.forEach((n) => window.addEventListener(n, onTouch, { passive: true, once: true }));
    const onErr = (e: ErrorEvent) => reportJsError(e.message || "error");
    const onRej = (e: PromiseRejectionEvent) => reportJsError("unhandled: " + String((e.reason && (e.reason.message || e.reason)) || ""));
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onRej);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      evs.forEach((n) => window.removeEventListener(n, onTouch));
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onRej);
    };
  }, [event, lang]);
  return null;
}
