"use client";

import { useState } from "react";
import type { Locale } from "@/lib/locale";

/** One-tap share (iMessage, WhatsApp, Messenger...) with a copy-link fallback. */
export default function ShareButton({ url, locale, kind }: { url: string; locale: Locale; kind: "video" | "photo" }) {
  const [copied, setCopied] = useState(false);
  const es = locale === "es";
  const text = es
    ? kind === "video" ? "¡Mira nuestro video mágico de Navidad! 🎄" : "¡Mira nuestra foto mágica de Navidad! 🎄"
    : kind === "video" ? "Look at our Magic Christmas Video! 🎄" : "Look at our Magic Christmas photo! 🎄";

  async function share() {
    const abs = new URL(url, window.location.origin).toString();
    try {
      if (navigator.share) {
        await navigator.share({ title: "Magic Christmas Video", text, url: abs });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${abs}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(es ? "Copia este enlace:" : "Copy this link:", abs);
    }
  }

  return (
    <button type="button" onClick={() => void share()} className="btn btn-green !min-h-[80px] !px-3 !text-xl">
      {copied ? (es ? "¡Enlace copiado!" : "Link copied!") : es ? "📤 Compartir" : "📤 Share"}
    </button>
  );
}
