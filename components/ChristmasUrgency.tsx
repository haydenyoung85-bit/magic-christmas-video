"use client";

import { useEffect, useState } from "react";

const DEFAULT_TEXT = "Make your Christmas video tonight";
const DEFAULT_TEXT_ES = "Haz tu video de Navidad hoy";

/** Whole days from today until December 25, counted on the America/Chicago calendar. */
function daysUntilChristmas(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const today = Date.UTC(get("year"), get("month") - 1, get("day"));
  const christmas = Date.UTC(get("year"), 11, 25);
  return Math.round((christmas - today) / 86_400_000);
}

function urgencyText(days: number, es: boolean): string {
  if (es) {
    if (days > 1) return `Faltan ${days} días para Navidad — haz el tuyo hoy`;
    if (days === 1) return "Falta 1 día para Navidad — haz el tuyo hoy";
    if (days === 0) return "¡Feliz Navidad! Haz el tuyo hoy";
    return DEFAULT_TEXT_ES;
  }
  if (days > 1) return `${days} days to Christmas — make yours tonight`;
  if (days === 1) return "1 day to Christmas — make yours tonight";
  if (days === 0) return "Merry Christmas! Make yours today";
  return DEFAULT_TEXT;
}

export default function ChristmasUrgency({ locale = "en" }: { locale?: "en" | "es" }) {
  const es = locale === "es";
  const [text, setText] = useState(es ? DEFAULT_TEXT_ES : DEFAULT_TEXT);

  useEffect(() => {
    setText(urgencyText(daysUntilChristmas(new Date()), es));
  }, [es]);

  return <p className="text-lg font-bold text-berry">{text}</p>;
}
