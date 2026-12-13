"use client";

import { useState } from "react";
import { tr, type Locale } from "@/lib/locale";

/** One-tap share (iMessage, WhatsApp, Messenger...) with a copy-link fallback. */
export default function ShareButton({ url, locale, kind }: { url: string; locale: Locale; kind: "video" | "photo" }) {
  const [copied, setCopied] = useState(false);
  const LOC = locale;
  const text =
    kind === "video"
      ? tr(LOC, "Look at our Magic Christmas Video! 🎄", "¡Mira nuestro video mágico de Navidad! 🎄", "Olha nosso Vídeo Mágico de Natal! 🎄", "Schauen Sie sich unser magisches Weihnachtsvideo an! 🎄")
      : tr(LOC, "Look at our Magic Christmas photo! 🎄", "¡Mira nuestra foto mágica de Navidad! 🎄", "Olha nossa Foto Mágica de Natal! 🎄", "Schauen Sie sich unser magisches Weihnachtsfoto an! 🎄");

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
      window.prompt(tr(LOC, "Copy this link:", "Copia este enlace:", "Copie este link:", "Link kopieren:"), abs);
    }
  }

  return (
    <button type="button" onClick={() => void share()} className="btn btn-green !min-h-[80px] !px-3 !text-xl">
      {copied ? (tr(LOC, "Link copied!", "¡Enlace copiado!", "Link copiado!", "Link kopiert!")) : tr(LOC, "📤 Share", "📤 Compartir", "📤 Compartilhar", "📤 Teilen")}
    </button>
  );
}
