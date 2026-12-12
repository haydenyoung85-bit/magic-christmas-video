"use client";

import { useEffect, useState } from "react";

const DEFAULT_TEXT = "Christmas is almost here — order by December 23 to have it ready for Christmas.";

/** Whole days from today until December 25, counted in the visitor's local time. */
function daysUntilChristmas(now: Date): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const christmas = new Date(now.getFullYear(), 11, 25);
  return Math.round((christmas.getTime() - today.getTime()) / 86_400_000);
}

const DEFAULT_TEXT_ES = "¡Ya casi es Navidad! Pide antes del 23 de diciembre para tenerlo listo para Navidad.";

export default function ChristmasUrgency({ locale = "en" }: { locale?: "en" | "es" }) {
  const es = locale === "es";
  const [text, setText] = useState(es ? DEFAULT_TEXT_ES : DEFAULT_TEXT);

  useEffect(() => {
    const days = daysUntilChristmas(new Date());
    if (es) {
      if (days === 1) setText("¡Mañana es Navidad! Pide ahora para tenerlo listo para Navidad.");
      else if (days > 1) setText(`Solo faltan ${days} días para Navidad — pide antes del 23 de diciembre para tenerlo listo.`);
      else setText(DEFAULT_TEXT_ES);
      return;
    }
    if (days === 1) setText("Christmas is tomorrow — order now to have it ready for Christmas.");
    else if (days > 1) setText(`Only ${days} days until Christmas — order by December 23 to have it ready for Christmas.`);
    else setText(DEFAULT_TEXT);
  }, [es]);

  return <p className="text-lg font-bold text-berry">{text}</p>;
}
