"use client";

import { useEffect, useRef } from "react";
import type { Example } from "@/lib/examples";

/** Above-the-fold autoplay example (muted, looping) with the customer's "before" photo as a small inset. */
export default function PtHeroVideo({ ex, photoLabel = "Sua foto", filmLabel = "Seu filme", caption }: { ex: Example; photoLabel?: string; filmLabel?: string; caption?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, []);
  return (
    <figure className="mx-auto w-full space-y-1">
    <div className="relative mx-auto aspect-[4/5] w-[200px] overflow-hidden rounded-3xl border-4 border-gold bg-pine shadow-lg" data-testid="pt-hero-video">
      {/* Poster shows instantly; bottom-anchored crop keeps the faces. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ex.poster ?? ex.photo} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-bottom" fetchPriority="high" />
      <video
        ref={ref}
        src={ex.video}
        poster={ex.poster}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-label="Exemplo de vídeo de Natal feito com uma foto de família"
        className="relative h-full w-full object-cover object-bottom"
      />
      <div className="absolute bottom-2 left-2 w-[70px] overflow-hidden rounded-xl border-2 border-white bg-cream shadow-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ex.photo} alt="Foto original" className="aspect-[3/4] w-full object-cover" />
        <div className="bg-white py-0.5 text-center text-[10px] font-extrabold leading-none text-pine">{photoLabel}</div>
      </div>
      <span className="absolute right-2 top-2 rounded-full bg-berry px-2.5 py-0.5 text-sm font-extrabold text-white">{filmLabel}</span>
    </div>
    {caption ? <figcaption data-testid="pair-caption" className="whitespace-nowrap text-center text-[12.5px] font-extrabold leading-tight text-pine">{caption}</figcaption> : null}
    </figure>
  );
}
