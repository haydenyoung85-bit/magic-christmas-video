"use client";

import { useEffect, useRef, useState } from "react";
import type { Example } from "@/lib/examples";

export default function HeroBeforeAfter({ ex, locale }: { ex: Example; locale: "en" | "es" }) {
  const es = locale === "es";
  const ref = useRef<HTMLVideoElement>(null);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, []);

  function toggleSound() {
    const v = ref.current;
    if (!v) return;
    const next = !sound;
    v.muted = !next;
    setSound(next);
    if (next) v.play().catch(() => {});
  }

  return (
    <div className="mx-auto flex max-w-[360px] items-center justify-center gap-1.5">
      <figure className="min-w-0 flex-1">
        <div className="mx-auto aspect-[9/16] w-full max-w-[136px] overflow-hidden rounded-2xl border-4 border-white bg-cream shadow-lg sm:max-w-[170px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ex.photo} alt={es ? "Foto familiar original" : "Original family photo"} className="h-full w-full object-cover" />
        </div>
        <figcaption className="mt-1 text-sm font-extrabold leading-tight text-pine">{es ? "Antes · Tu foto" : "Before · Your photo"}</figcaption>
      </figure>

      <div aria-hidden className="-mx-0.5 flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-full bg-berry text-xl font-extrabold text-white shadow-md">→</div>

      <figure className="min-w-0 flex-1">
        <div className="relative mx-auto aspect-[9/16] w-full max-w-[136px] overflow-hidden rounded-2xl border-4 border-gold bg-pine shadow-lg sm:max-w-[170px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ex.poster ?? ex.photo} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
          <video
            ref={ref}
            src={ex.video}
            poster={ex.poster}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-label={es ? "Ejemplo de tarjeta de Navidad en video" : "Example Christmas video card made from a family photo"}
            className="relative h-full w-full object-cover"
          />
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={sound}
            className="absolute inset-x-1.5 bottom-1.5 min-h-[40px] rounded-full bg-black/70 px-2 text-sm font-bold text-white active:bg-black/90"
          >
            {es ? (sound ? "🔇 Silenciar" : "🔊 Sonido") : sound ? "🔇 Mute" : "🔊 Sound"}
          </button>
        </div>
        <figcaption className="mt-1 text-sm font-extrabold leading-tight text-berry">{es ? "Después · Tu video" : "After · Your video"}</figcaption>
      </figure>
    </div>
  );
}
