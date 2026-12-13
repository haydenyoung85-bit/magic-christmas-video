"use client";

import { useEffect, useRef } from "react";
import type { Example } from "@/lib/examples";

/** Above-the-fold autoplay example (muted, looping) with the customer's "before" photo as a small inset. */
export default function PtHeroVideo({ ex }: { ex: Example }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, []);
  return (
    <div className="relative mx-auto aspect-[4/5] w-[224px] overflow-hidden rounded-3xl border-4 border-gold bg-pine shadow-lg" data-testid="pt-hero-video">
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
      <div className="absolute bottom-2 left-2 w-[58px] overflow-hidden rounded-xl border-2 border-white bg-cream shadow-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ex.photo} alt="Foto original" className="aspect-[3/4] w-full object-cover" />
        <div className="bg-white py-0.5 text-center text-[10px] font-extrabold leading-none text-pine">Sua foto</div>
      </div>
      <span className="absolute right-2 top-2 rounded-full bg-berry px-2.5 py-0.5 text-sm font-extrabold text-white">Seu filme</span>
    </div>
  );
}
