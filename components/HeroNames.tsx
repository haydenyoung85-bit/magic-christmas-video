"use client";
import { useEffect, useState } from "react";

/** Animated rotating names under the hero ("Made for: Grandma"), live from /admin. */
export default function HeroNames({ lead, names }: { lead: string; names: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (names.length < 2) return;
    const id = setInterval(() => setI((x) => (x + 1) % names.length), 2200);
    return () => clearInterval(id);
  }, [names.length]);
  if (!names.length) return null;
  return (
    <p className="font-heading text-2xl font-semibold text-pine" data-testid="hero-names">
      {lead} <span key={i} className="mcv-name text-berry">{names[i]}</span>
    </p>
  );
}
