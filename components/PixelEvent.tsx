"use client";

import { useEffect } from "react";
import { pixelTrack } from "@/lib/pixel";

/** Fires one standard Pixel event on mount (e.g. ViewContent on the homepage). */
export default function PixelEvent({ event, params }: { event: string; params?: Record<string, unknown> }) {
  const key = JSON.stringify(params ?? {});
  useEffect(() => {
    pixelTrack(event, params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, key]);
  return null;
}
