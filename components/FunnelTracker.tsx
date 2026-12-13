"use client";

import { useEffect } from "react";
import { localeFromPath, toLocale, type Locale } from "@/lib/locale";

type ClientEvent = "homepage_view" | "create_view" | "photo_uploaded" | "preview_shown" | "pix_copied" | "upload_start" | "upload_success" | "upload_fail" | "sample_used";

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
export function trackFunnel(event: ClientEvent, lang?: Locale, orderId?: string, reason?: string): void {
  try {
    if (typeof window === "undefined" || isAdminVisit()) return;
    const body = JSON.stringify({ event, lang: lang ?? pageLocale(), variant: pageVariant(), ...(orderId ? { orderId } : {}), ...(reason ? { reason } : {}) });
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

/** Logs a page view once per mount. Renders nothing. */
export default function FunnelTracker({ event, lang }: { event: "homepage_view" | "create_view"; lang?: Locale }) {
  useEffect(() => {
    captureAttrib();
    trackFunnel(event, lang);
  }, [event, lang]);
  return null;
}
