"use client";

import { usePathname } from "next/navigation";
import { useLocale } from "./useLocale";
import type { Locale } from "@/lib/locale";

type PerLang = Record<Locale, string>;

/** Announcement banner + optional ticker, both live from /admin config. */
export function TopBar({ announcement, ticker, showAnnouncement, showTicker }: { announcement: PerLang; ticker: string; showAnnouncement: boolean; showTicker: boolean }) {
  const pathname = usePathname() || "/";
  const locale = useLocale();
  if (pathname.startsWith("/admin")) return null;
  const text = announcement[locale];
  return (
    <>
      {showAnnouncement && text ? (
        <div data-testid="announcement" className="bg-berry px-3 py-1.5 text-center text-sm font-extrabold text-white sm:text-base">{text}</div>
      ) : null}
      {showTicker && ticker ? (
        <div className="overflow-hidden whitespace-nowrap bg-pine py-1 text-sm font-bold text-white" aria-hidden>
          <div className="mcv-ticker inline-block">{(ticker + "   •   ").repeat(6)}{(ticker + "   •   ").repeat(6)}</div>
        </div>
      ) : null}
    </>
  );
}
