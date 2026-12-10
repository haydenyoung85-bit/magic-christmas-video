"use client";

import { useEffect, useRef, useState } from "react";
import type { Example } from "@/lib/examples";

export default function ExampleCard({ ex }: { ex: Example }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (ref.current?.error) setBroken(true);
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
            <img src={ex.poster ?? ex.photo} alt="Example video coming soon" className="aspect-[9/16] w-full rounded-xl object-cover" />
          ) : (
            <video
              ref={ref}
              src={ex.video}
              poster={ex.poster}
              autoPlay
              muted
              loop
              playsInline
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
