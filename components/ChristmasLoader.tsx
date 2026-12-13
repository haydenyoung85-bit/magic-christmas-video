"use client";

import { tr } from "@/lib/locale";
import { useEffect, useMemo, useState } from "react";

type Mode = "preview" | "video" | "photo";
type Locale = "en" | "es" | "pt-br" | "de";

const EXPECTED_MS: Record<Mode, number> = { preview: 15000, video: 55000, photo: 10000 };
const STAGE_MS: Record<Mode, number> = { preview: 3000, video: 8000, photo: 2500 };
const REASSURE_MS = 4500;

const ICONS = ["⭐", "🎄", "🔔", "✨", "🎁", "⭐"];

function formatNames(input?: string | string[] | null, locale: Locale = "en"): string {
  const and = locale === "es" ? "y" : locale === "pt-br" ? "e" : locale === "de" ? "und" : "and";
  const list = (Array.isArray(input) ? input : (input ?? "").split(/\s*\|\s*|,|\s+&\s+/))
    .map((n) => n.trim())
    .filter(Boolean);
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} ${and} ${list[1]}`;
  return `${list.slice(0, -1).join(", ")} ${and} ${list[list.length - 1]}`;
}

const CSS = `
.mcv-loader { position: relative; overflow: hidden; border-radius: 1.25rem; border: 3px solid #165B33;
  background: linear-gradient(180deg, #FFFDF7 0%, #FFF3DC 100%); box-shadow: 0 6px 0 #0F4426; padding: 1.25rem 1rem 1.1rem; }
.mcv-loader-snow { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 1; }
.mcv-flake { position: absolute; top: -12%; color: #8FB2C6; opacity: .85; animation: mcv-fall linear infinite; will-change: transform; }
@keyframes mcv-fall { 0% { transform: translateY(0) translateX(0) rotate(0deg); } 50% { transform: translateY(60vh) translateX(10px) rotate(160deg); } 100% { transform: translateY(130vh) translateX(-6px) rotate(320deg); } }
.mcv-drift-zone { position: relative; height: 128px; margin: .25rem 0 .5rem; z-index: 3; }
.mcv-drifter { position: absolute; top: 0; left: -64px; width: 60px; height: 60px; border: 0; background: transparent; padding: 0;
  font-size: 38px; line-height: 60px; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent;
  animation: mcv-drift linear infinite; will-change: transform; }
@keyframes mcv-drift { 0% { transform: translateX(0) translateY(0) rotate(-8deg); } 25% { transform: translateX(calc(25vw + 16px)) translateY(14px) rotate(8deg); }
  50% { transform: translateX(calc(50vw + 32px)) translateY(-4px) rotate(-6deg); } 75% { transform: translateX(calc(75vw + 48px)) translateY(16px) rotate(8deg); }
  100% { transform: translateX(calc(100vw + 70px)) translateY(4px) rotate(-8deg); } }
.mcv-drifter.pop { animation: none; opacity: 0; transition: opacity .35s ease .25s; }
.mcv-drifter.pop .mcv-ico { display: inline-block; animation: mcv-pop .3s ease-out forwards; }
@keyframes mcv-pop { 0% { transform: scale(1); } 60% { transform: scale(1.6); filter: drop-shadow(0 0 10px #E0A526); } 100% { transform: scale(.2); } }
.mcv-spark { position: absolute; left: 50%; top: 50%; font-size: 18px; pointer-events: none; animation: mcv-spark .6s ease-out forwards; }
@keyframes mcv-spark { 0% { transform: translate(-50%,-50%) scale(.4); opacity: 1; } 100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.2); opacity: 0; } }
.mcv-bar { position: relative; height: 22px; border-radius: 999px; background: #F3E4C4; border: 2px solid #165B33; overflow: hidden; }
.mcv-bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #165B33, #2E8B57 60%, #E0A526);
  transition: width .5s linear; }
@keyframes mcv-shimmer { 0% { background-position: 200% 0; } 100% { background-position: 0 0; } }
.mcv-stage { animation: mcv-fade .45s ease-out; }
@keyframes mcv-fade { 0% { opacity: 0; transform: translateY(6px); } 100% { opacity: 1; transform: translateY(0); } }
.mcv-content { position: relative; z-index: 2; }
@media (prefers-reduced-motion: reduce) { .mcv-flake, .mcv-drifter, .mcv-bar-fill { animation: none !important; } .mcv-drifter { left: auto; } }
`;

export default function ChristmasLoader({ mode, names, locale = "en", title }: { mode: Mode; names?: string | string[] | null; locale?: Locale; title?: string }) {
  const LOC = locale;
  const es = LOC === "es";
  const pt = LOC === "pt-br";
  const de = LOC === "de";
  const [elapsed, setElapsed] = useState(0);
  const [caught, setCaught] = useState(0);
  const [popped, setPopped] = useState<Record<number, number>>({});

  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setElapsed(Date.now() - start), 250);
    return () => clearInterval(t);
  }, []);

  const name = formatNames(names, locale);
  const expected = EXPECTED_MS[mode];

  // Progress: eases smoothly to ~92% over the expected time, then gently creeps toward 98.5% (never backwards, never 0).
  const progress = useMemo(() => {
    if (elapsed <= expected) {
      const x = elapsed / expected;
      return 3 + 89 * (1 - Math.pow(1 - x, 1.6));
    }
    const over = (elapsed - expected) / 1000;
    return 92 + 6.5 * (1 - Math.exp(-over / 45));
  }, [elapsed, expected]);

  const stages = useMemo(
    () =>
      de
        ? [
            "Ihr Foto wird gesucht …",
            "Ihre Zeichnung wird gemalt …",
            "Der Schnee wird gestreut …",
            name ? `„Frohe Weihnachten, ${name}“ wird geschrieben …` : "„Frohe Weihnachten“ wird geschrieben …",
            "Gleich geschafft …",
          ]
        : pt
        ? [
            "Encontrando sua foto…",
            "Pintando seu desenho…",
            "Colocando a neve…",
            name ? `Escrevendo Feliz Natal, ${name}…` : "Escrevendo Feliz Natal…",
            "Quase pronto…",
          ]
        : es
        ? [
            "Buscando tu foto…",
            "Pintando tu caricatura…",
            "Agregando la nieve…",
            name ? `Escribiendo Feliz Navidad, ${name}…` : "Escribiendo Feliz Navidad…",
            "Casi listo…",
          ]
        : [
            "Finding your photo…",
            "Painting your cartoon…",
            "Adding the snow…",
            name ? `Writing Merry Christmas, ${name}…` : "Writing Merry Christmas…",
            "Almost there…",
          ],
    [name, es, pt, de],
  );
  const stageMs = STAGE_MS[mode];
  const stageIndex = Math.floor(elapsed / stageMs);
  const overtime = stageIndex >= stages.length || elapsed > expected * 1.15;
  const stage = overtime ? stages[stageIndex % stages.length] : stages[stageIndex];

  const reassurances = de
    ? mode === "preview"
      ? ["Das dauert meist weniger als eine Minute", "Ihre Vorschau ist kostenlos – Sie zahlen nur, wenn sie Ihnen gefällt"]
      : mode === "photo"
        ? ["Nur noch wenige Sekunden", "Wir schicken Ihnen Ihr Foto auch per E-Mail"]
        : ["Das dauert meist weniger als eine Minute", "Wir schicken Ihnen Ihr Video auch per E-Mail, sobald es fertig ist"]
    : pt
    ? mode === "preview"
      ? ["Normalmente leva menos de um minuto", "Sua prévia é grátis — você só paga se amar"]
      : mode === "photo"
        ? ["Só mais alguns segundos", "Também vamos mandar sua foto por e-mail"]
        : ["Normalmente leva menos de um minuto", "Também vamos mandar seu vídeo por e-mail assim que ficar pronto"]
    : es
    ? mode === "preview"
      ? ["Normalmente toma menos de un minuto", "Tu vista previa es gratis — solo pagas si te encanta"]
      : mode === "photo"
        ? ["Solo unos segundos más", "También te enviaremos tu foto por correo"]
        : ["Normalmente toma menos de un minuto", "También te enviaremos tu video por correo en cuanto esté listo"]
    : mode === "preview"
      ? ["This usually takes under a minute", "Your preview is free — you only pay if you love it"]
      : mode === "photo"
        ? ["Just a few more seconds", "We'll also email your photo to you"]
        : ["This usually takes under a minute", "We'll also email your video as soon as it's ready"];
  const reassurance = reassurances[Math.floor(elapsed / REASSURE_MS) % reassurances.length];

  const flakes = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        left: `${(i * 4.7 + (i % 3) * 3) % 100}%`,
        dur: `${5 + (i % 6)}s`,
        delay: `${-((i * 0.73) % 8)}s`,
        size: `${12 + (i % 4) * 5}px`,
      })),
    [],
  );
  const drifters = useMemo(
    () =>
      Array.from({ length: 4 }, (_, i) => ({
        icon: ICONS[i % ICONS.length],
        top: `${6 + (i % 3) * 34}px`,
        dur: `${9 + i * 1.5}s`,
        delay: `${-(i * 2.6)}s`,
      })),
    [],
  );

  function tap(i: number) {
    if (popped[i]) return;
    setCaught((c) => c + 1);
    const stamp = Date.now();
    setPopped((p) => ({ ...p, [i]: stamp }));
    setTimeout(() => setPopped((p) => {
      if (p[i] !== stamp) return p;
      const n = { ...p };
      delete n[i];
      return n;
    }), 1400);
  }

  return (
    <div className="mcv-loader text-center" role="status" aria-live="polite">
      <style>{CSS}</style>
      <div className="mcv-loader-snow" aria-hidden>
        {flakes.map((f, i) => (
          <span key={i} className="mcv-flake" style={{ left: f.left, animationDuration: f.dur, animationDelay: f.delay, fontSize: f.size }}>
            ❄
          </span>
        ))}
      </div>

      <div className="mcv-content">
        <h2 className="font-heading text-2xl font-semibold text-berry">
          {title ? title : de
            ? mode === "preview" ? "Ihre kostenlose Vorschau entsteht" : mode === "photo" ? "Ihr Weihnachtsfoto wird vorbereitet" : "Ihr Weihnachtsvideo entsteht"
            : pt
            ? mode === "preview" ? "Fazendo sua prévia grátis" : mode === "photo" ? "Preparando sua foto de Natal" : "Fazendo seu vídeo de Natal"
            : es
            ? mode === "preview" ? "Haciendo tu vista previa gratis" : mode === "photo" ? "Preparando tu foto de Navidad" : "Haciendo tu video de Navidad"
            : mode === "preview" ? "Making your free preview" : mode === "photo" ? "Getting your Christmas photo ready" : "Making your Christmas video"}
        </h2>

        <div className="mcv-drift-zone" aria-hidden={false}>
          {drifters.map((d, i) => (
            <button
              key={i}
              type="button"
              aria-label={tr(LOC, "Catch a star", "Atrapa una estrella", "Pegue uma estrela", "Fangen Sie einen Stern")}
              className={`mcv-drifter${popped[i] ? " pop" : ""}`}
              style={{ top: d.top, animationDuration: d.dur, animationDelay: d.delay }}
              onClick={() => tap(i)}
              tabIndex={-1}
            >
              <span className="mcv-ico" aria-hidden>{d.icon}</span>
              {popped[i] && (
                <>
                  <span className="mcv-spark" style={{ ["--dx" as string]: "-26px", ["--dy" as string]: "-24px" }} aria-hidden>✨</span>
                  <span className="mcv-spark" style={{ ["--dx" as string]: "26px", ["--dy" as string]: "-20px" }} aria-hidden>✨</span>
                  <span className="mcv-spark" style={{ ["--dx" as string]: "0px", ["--dy" as string]: "28px" }} aria-hidden>⭐</span>
                </>
              )}
            </button>
          ))}
        </div>

        <p className="text-lg font-bold text-pine">
          {de
            ? caught === 0 ? "Tippen Sie beim Warten auf die fallenden Sterne!" : `Sie haben ${caught} ${caught === 1 ? "Stern" : "Sterne"} gefangen!`
            : pt
            ? caught === 0 ? "Toque nas estrelas enquanto espera!" : `Você pegou ${caught} estrela${caught === 1 ? "" : "s"}!`
            : es
            ? caught === 0 ? "¡Toca las estrellas mientras esperas!" : `¡Atrapaste ${caught} estrella${caught === 1 ? "" : "s"}!`
            : caught === 0 ? "Tap the falling stars while you wait!" : `You caught ${caught} star${caught === 1 ? "" : "s"}!`}
        </p>

        <p key={stage} className="mcv-stage mt-3 font-heading text-2xl font-semibold text-pine">
          {stage}
        </p>

        <div className="mcv-bar mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
          <div className="mcv-bar-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-1 text-base font-bold text-ink">{Math.round(progress)}%</p>

        {overtime && <p className="mt-2 text-lg font-bold text-berry">{tr(LOC, "Still working — great art takes a moment", "Seguimos trabajando — el buen arte toma un momento", "Ainda trabalhando — arte boa leva um tempinho", "Wir arbeiten noch – gute Kunst braucht einen Moment")}</p>}

        <p key={reassurance} className="mcv-stage mt-2 text-lg">{reassurance}</p>
      </div>
    </div>
  );
}
