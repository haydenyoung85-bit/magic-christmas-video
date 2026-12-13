"use client";

import { tr, type Locale } from "@/lib/locale";
import { useEffect, useRef, useState } from "react";
import type { Example } from "@/lib/examples";

// Only one demo plays with sound at a time: unmuting one tells the others to mute.
const UNMUTE_EVENT = "example-unmuted";

export default function ExampleCard({ ex, locale = "en" }: { ex: Example; locale?: Locale }) {
  const LOC = locale;
  const ref = useRef<HTMLVideoElement>(null);
  const [broken, setBroken] = useState(false);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // Some phone browsers block autoplay; retry once the page is shown.
    v.muted = true;
    v.play().catch(() => {});
    if (v.error) setBroken(true);
    const onOther = (e: Event) => {
      if ((e as CustomEvent).detail === v) return;
      v.muted = true;
      setSound(false);
    };
    window.addEventListener(UNMUTE_EVENT, onOther);
    return () => window.removeEventListener(UNMUTE_EVENT, onOther);
  }, []);

  function toggleSound() {
    const v = ref.current;
    if (!v) return;
    const next = !sound;
    v.muted = !next;
    setSound(next);
    if (next) {
      window.dispatchEvent(new CustomEvent(UNMUTE_EVENT, { detail: v }));
      v.play().catch(() => {});
    }
  }

  return (
    <div className="card">
      <h3 className="mb-3 font-heading text-2xl font-semibold text-pine">{ex.title}</h3>
      <div className="grid grid-cols-2 gap-3">
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ex.photo} loading="lazy" alt={`Photo: ${ex.title}`} className="aspect-[9/16] w-full rounded-xl object-cover" />
          <figcaption className="mt-1 text-center text-lg font-bold">{tr(LOC, "Your photo", "Tu foto", "Sua foto", "Ihr Foto")}</figcaption>
        </figure>
        <figure>
          {broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ex.poster ?? ex.photo} alt={"Video: " + ex.title} className="aspect-[9/16] w-full rounded-xl object-cover" />
          ) : (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ex.poster ?? ex.photo} alt="" aria-hidden className="absolute inset-0 h-full w-full rounded-xl object-cover" />
              <video
                ref={ref}
                src={ex.video}
                poster={ex.poster}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                onError={() => setBroken(true)}
                className="relative aspect-[9/16] w-full rounded-xl bg-transparent object-cover"
              />
              <button
                type="button"
                onClick={toggleSound}
                aria-pressed={sound}
                className="absolute inset-x-2 bottom-2 min-h-[48px] rounded-full bg-black/70 px-3 text-lg font-bold text-white shadow-lg active:bg-black/90"
              >
                {sound ? tr(LOC, "🔇 Mute", "🔇 Silenciar", "🔇 Sem som", "🔇 Ton aus") : tr(LOC, "🔊 Sound", "🔊 Sonido", "🔊 Som", "🔊 Ton an")}
              </button>
            </div>
          )}
          <figcaption className="mt-1 text-center text-lg font-bold">{tr(LOC, "Your video", "Tu video", "Seu vídeo", "Ihr Video")}</figcaption>
        </figure>
      </div>
    </div>
  );
}
