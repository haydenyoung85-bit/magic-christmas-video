"use client";

import { useEffect, useState } from "react";

const DEFAULT_TEXT = "Christmas is almost here — order by December 23 to have it ready for Christmas.";

/** Whole days from today until December 25, counted in the visitor's local time. */
function daysUntilChristmas(now: Date): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const christmas = new Date(now.getFullYear(), 11, 25);
  return Math.round((christmas.getTime() - today.getTime()) / 86_400_000);
}

export default function ChristmasUrgency() {
  const [text, setText] = useState(DEFAULT_TEXT);

  useEffect(() => {
    const days = daysUntilChristmas(new Date());
    if (days === 1) setText("Christmas is tomorrow — order now to have it ready for Christmas.");
    else if (days > 1) setText(`Only ${days} days until Christmas — order by December 23 to have it ready for Christmas.`);
    else setText(DEFAULT_TEXT);
  }, []);

  return <p className="text-lg font-bold text-berry">{text}</p>;
}
