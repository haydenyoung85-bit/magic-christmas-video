"use client";

import { useEffect } from "react";
import type { Locale } from "@/lib/locale";

type ClientEvent = "homepage_view" | "create_view" | "photo_uploaded" | "preview_shown";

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
    return p === "/es" || p.startsWith("/es/") || new URLSearchParams(window.location.search).get("lang") === "es" ? "es" : "en";
  } catch {
    return "en";
  }
}

/** Fire-and-forget funnel beacon. Never throws and never affects the page. */
export function trackFunnel(event: ClientEvent, lang?: Locale): void {
  try {
    if (typeof window === "undefined" || isAdminVisit()) return;
    const body = JSON.stringify({ event, lang: lang ?? pageLocale() });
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
    trackFunnel(event, lang);
  }, [event, lang]);
  return null;
}
