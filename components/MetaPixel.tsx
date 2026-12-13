"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ensurePixel, pixelTrack } from "@/lib/pixel";

/** Loads the Meta Pixel once and fires PageView on every page, including client-side navigation. */
export default function MetaPixel({ pixelId }: { pixelId?: string }) {
  if (typeof window !== "undefined" && pixelId) (window as unknown as { __mcvPixelId?: string }).__mcvPixelId = pixelId;
  const pathname = usePathname();
  useEffect(() => {
    if (pathname?.startsWith("/admin")) return;
    ensurePixel();
    pixelTrack("PageView");
  }, [pathname]);
  return <Script id="meta-pixel" src="https://connect.facebook.net/en_US/fbevents.js" strategy="afterInteractive" />;
}
