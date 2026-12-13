"use client";

import { useEffect, useRef } from "react";

/** Tiny muted looping example (shows the magic in 2 seconds without pushing the form down). */
export default function StartMiniVideo({ video, poster, photo, badge = "▶ filme", label = "Exemplo: foto que virou vídeo de Natal" }: { video: string; poster?: string; photo: string; badge?: string; label?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, []);
  return (
    <div className="relative h-[132px] w-[106px] shrink-0 -rotate-2 overflow-hidden rounded-2xl border-[3px] border-gold bg-pine shadow-md" data-testid="start-mini-video">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster ?? photo} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-bottom" fetchPriority="high" />
      <video ref={ref} src={video} poster={poster} autoPlay muted loop playsInline preload="auto" aria-label={label} className="relative h-full w-full object-cover object-bottom" />
      <div className="absolute bottom-1 left-1 w-[36px] overflow-hidden rounded-md border-2 border-white shadow">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" aria-hidden className="aspect-[3/4] w-full object-cover" />
      </div>
      <span className="absolute right-1 top-1 rounded-full bg-berry px-1.5 text-[10px] font-extrabold leading-4 text-white">{badge}</span>
    </div>
  );
}
