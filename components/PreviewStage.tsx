import type { Locale } from "@/lib/locale";

const BADGE: Record<Locale, string> = {
  en: "🎬 Animated preview — the final version includes music and full HD animation",
  es: "🎬 Vista previa animada — la versión final incluye música y animación completa en HD",
  "pt-br": "🎬 Prévia animada — a versão final inclui música e animação completa em HD",
  de: "🎬 Animierte Vorschau — die fertige Version enthält Musik und volle HD-Animation",
};

// Deterministic flakes (no Math.random: identical on server and client, no hydration mismatch).
const FLAKES = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 11) % 96 + 2,
  size: 4 + ((i * 5) % 5),
  dur: 6 + ((i * 7) % 6),
  delay: -((i * 13) % 9),
  drift: ((i % 2 ? 1 : -1) * (8 + ((i * 3) % 14))),
}));

/** Makes a still preview feel like a moving movie: slow Ken-Burns zoom, falling snow and a golden glow frame. Pure CSS, zero latency. */
export default function PreviewStage({ locale, children, testId, title }: { locale: Locale; children: React.ReactNode; testId?: string; title?: string }) {
  return (
    <div className="space-y-1.5" data-testid={testId}>
      <div className="mcv-stage relative mx-auto w-fit max-w-full overflow-hidden rounded-xl">
        <div className="mcv-kenburns">{children}</div>
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden data-testid="snow-overlay">
          {FLAKES.map((f, i) => (
            <span
              key={i}
              className="mcv-flake"
              style={{ left: f.left + "%", width: f.size, height: f.size, animationDuration: f.dur + "s", animationDelay: f.delay + "s", ["--drift" as string]: f.drift + "px" }}
            />
          ))}
        </div>
        {title ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent px-3 pb-2.5 pt-10 text-center" data-testid="poster-title">
            <p className="font-heading text-[22px] font-semibold leading-tight text-white drop-shadow">{title}</p>
          </div>
        ) : null}
      </div>
      <p data-testid="preview-badge" className="rounded-xl bg-white/80 px-2.5 py-1 text-center text-[13.5px] font-bold leading-snug text-pine">{BADGE[locale]}</p>
    </div>
  );
}
