"use client";

import { useEffect, useRef, useState } from "react";
import type { Example } from "@/lib/examples";

export default function ExampleCard({ ex }: { ex: Example }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // Some phone browsers block autoplay; retry once the page is shown.
    v.muted = true;
    v.play().catch(() => {});
    if (v.error) setBroken(true);
  }, []);

  return (
    <div className="card">
      <h3 className="mb-3 font-heading text-2xl font-semibold text-pine">{ex.title}</h3>
      <div className="grid grid-cols-2 gap-3">
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ex.photo} alt={`Photo: ${ex.title}`} className="aspect-[9/16] w-full rounded-xl object-cover" />
          <figcaption className="mt-1 text-center text-lg font-bold">Your photo</figcaption>
        </figure>
        <figure>
          {broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ex.poster ?? ex.photo} alt={"Video: " + ex.title} className="aspect-[9/16] w-full rounded-xl object-cover" />
          ) : (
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
              className="aspect-[9/16] w-full rounded-xl bg-pine object-cover"
            />
          )}
          <figcaption className="mt-1 text-center text-lg font-bold">Your video</figcaption>
        </figure>
      </div>
    </div>
  );
}
