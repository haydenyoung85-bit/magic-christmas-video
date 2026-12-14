import type { Locale } from "@/lib/locale";

const BADGE: Record<Locale, string> = {
  en: "🎬 Animated preview — the final version includes music and full HD animation",
  es: "🎬 Vista previa animada — la versión final incluye música y animación completa en HD",
  "pt-br": "🎬 Prévia animada — a versão final inclui música e animação completa em HD",
  de: "🎬 Animierte Vorschau — die fertige Version enthält Musik und volle HD-Animation",
};

// Shown once the watermarked opening seconds of the customer's actual film swap in.
const MOVING_BADGE: Record<Locale, string> = {
  en: "🎬 This is the start of your film — the full version has music and plays to the end",
  es: "🎬 Este es el comienzo de tu película — la versión completa tiene música y se ve hasta el final",
  "pt-br": "🎬 Este é o começo do seu filme — a versão completa tem música e vai até o fim",
  de: "🎬 Das ist der Anfang Ihres Films — die volle Version hat Musik und spielt bis zum Ende",
};

const PENDING: Record<Locale, string> = {
  en: "Bringing your film to life…",
  es: "Dando vida a tu película…",
  "pt-br": "Dando vida ao seu filme…",
  de: "Ihr Film erwacht zum Leben…",
};

// Deterministic flakes (no Math.random: identical on server and client, no hydration mismatch).
const FLAKES = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 11) % 96 + 2,
  size: 4 + ((i * 5) % 5),
  dur: 6 + ((i * 7) % 6),
  delay: -((i * 13) % 9),
  drift: ((i % 2 ? 1 : -1) * (8 + ((i * 3) % 14))),
}));

/**
 * Poster first: slow Ken-Burns zoom, falling snow and a golden glow frame (pure CSS, zero latency).
 * When `moving` is set the child is the watermarked opening seconds of the customer's actual film,
 * so the fake zoom/snow drop away and the badge says plainly what they are watching.
 */
export default function PreviewStage({ locale, children, testId, title, moving, pending }: { locale: Locale; children: React.ReactNode; testId?: string; title?: string; moving?: boolean; pending?: boolean }) {
  return (
    <div className="space-y-1.5" data-testid={testId}>
      <div className="mcv-stage relative mx-auto w-fit max-w-full overflow-hidden rounded-xl">
        <div className={moving ? undefined : "mcv-kenburns"}>{children}</div>
        {pending && !moving ? (
          <p data-testid="clip-pending" className="pointer-events-none absolute left-1/2 top-2.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-[13px] font-bold text-white">
            {PENDING[locale]}
          </p>
        ) : null}
        {!moving && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden data-testid="snow-overlay">
            {FLAKES.map((f, i) => (
              <span
                key={i}
                className="mcv-flake"
                style={{ left: f.left + "%", width: f.size, height: f.size, animationDuration: f.dur + "s", animationDelay: f.delay + "s", ["--drift" as string]: f.drift + "px" }}
              />
            ))}
          </div>
        )}
        {title ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent px-3 pb-2.5 pt-10 text-center" data-testid="poster-title">
            <p className="font-heading text-[22px] font-semibold leading-tight text-white drop-shadow">{title}</p>
          </div>
        ) : null}
      </div>
      <p data-testid="preview-badge" className="rounded-xl bg-white/80 px-2.5 py-1 text-center text-[13.5px] font-bold leading-snug text-pine">{moving ? MOVING_BADGE[locale] : BADGE[locale]}</p>
    </div>
  );
}
