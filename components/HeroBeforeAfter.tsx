"use client";

import { tr, type Locale } from "@/lib/locale";
import { useEffect, useRef } from "react";
import type { Example } from "@/lib/examples";

export default function HeroBeforeAfter({ ex, locale }: { ex: Example; locale: Locale }) {
  const LOC = locale;
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, []);

  return (
    <div className="mx-auto flex max-w-[360px] items-center justify-center gap-1.5">
      <figure className="min-w-0 flex-1">
        <div className="mx-auto aspect-[9/16] w-full max-w-[136px] overflow-hidden rounded-2xl border-4 border-white bg-cream shadow-lg sm:max-w-[170px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ex.photo} alt={tr(LOC, "Original family photo", "Foto familiar original", "Foto original da família", "Originales Familienfoto")} className="h-full w-full object-cover" />
        </div>
        <figcaption className="mt-1 text-sm font-extrabold leading-tight text-pine">{tr(LOC, "Before · Your photo", "Antes · Tu foto", "Antes · Sua foto", "Vorher · Ihr Foto")}</figcaption>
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
            aria-label={tr(LOC, "Example Christmas video card made from a family photo", "Ejemplo de tarjeta de Navidad en video", "Exemplo de cartão de Natal em vídeo feito com uma foto de família", "Beispiel einer Weihnachts-Videokarte aus einem Familienfoto")}
            className="relative h-full w-full object-cover"
          />
        </div>
        <figcaption className="mt-1 text-sm font-extrabold leading-tight text-berry">{tr(LOC, "After · Your video", "Después · Tu video", "Depois · Seu vídeo", "Nachher · Ihr Video")}</figcaption>
      </figure>
    </div>
  );
}
