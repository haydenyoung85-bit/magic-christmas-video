"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/locale";

const T: Record<Locale, { prep: string; paint: string; stay: string; prepSub: string }> = {
  en: { prep: "Getting your photo ready…", paint: "Painting your magical Christmas preview… 🎄", stay: "Please stay on this screen — it takes about 20–35 seconds.", prepSub: "Just a moment, almost there." },
  es: { prep: "Preparando tu foto…", paint: "Pintando tu vista previa mágica de Navidad… 🎄", stay: "Quédate en esta pantalla: tarda unos 20–35 segundos.", prepSub: "Un momento, ya casi." },
  "pt-br": { prep: "Preparando sua foto…", paint: "Pintando sua prévia mágica de Natal… 🎄", stay: "Fique nesta tela — leva cerca de 20–35 segundos.", prepSub: "Só um instante, já está quase." },
  de: { prep: "Ihr Foto wird vorbereitet…", paint: "Ihre magische Weihnachtsvorschau wird gemalt… 🎄", stay: "Bitte bleiben Sie auf dieser Seite – es dauert etwa 20–35 Sekunden.", prepSub: "Einen Moment, gleich geschafft." },
};

/**
 * Fixed, centered progress card shown while a photo is being prepared or a preview is being generated.
 * It stays in the middle of the screen no matter where the page is scrolled, so nobody thinks the page froze.
 */
export default function ProgressOverlay({ locale, prep, making }: { locale: Locale; prep: { label: string; pct: number } | null; making: boolean }) {
  const [t0, setT0] = useState(0);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    if (!making) {
      setT0(0);
      setPct(0);
      return;
    }
    const start = Date.now();
    setT0(start);
    const id = setInterval(() => {
      const s = (Date.now() - start) / 1000;
      // Eases toward 94% over about 30 s and never reaches 100 until the preview arrives.
      setPct(Math.min(94, Math.round(94 * (1 - Math.exp(-s / 14)))));
    }, 400);
    return () => clearInterval(id);
  }, [making]);
  if (!prep && !making) return null;
  const L = T[locale];
  const showPct = making ? Math.max(8, pct) : prep ? prep.pct : 0;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" data-testid="progress-overlay" role="status" aria-live="polite">
      <div className="w-full max-w-sm rounded-3xl border-4 border-gold bg-paper p-6 text-center shadow-2xl">
        <p className="text-4xl" aria-hidden>{making ? "🎄" : "📸"}</p>
        <h2 className="mt-2 font-heading text-[22px] font-semibold leading-tight text-pine" data-testid="progress-title">{making ? L.paint : L.prep}</h2>
        <div className="mt-4 h-4 w-full overflow-hidden rounded-full bg-pine/15" aria-hidden>
          <div className="h-full rounded-full bg-gradient-to-r from-pine to-gold transition-all duration-500" style={{ width: showPct + "%" }} data-testid="progress-bar" />
        </div>
        <p className="mt-1 text-right text-[14px] font-bold text-pine">{showPct}%</p>
        <p className="mt-2 text-[16px] font-bold leading-snug text-ink/85" data-testid="progress-sub">{making ? L.stay : (prep?.label || L.prepSub)}</p>
        <span className="sr-only">{t0}</span>
      </div>
    </div>
  );
}
