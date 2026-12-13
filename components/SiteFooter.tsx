"use client";

import { usePathname } from "next/navigation";
import { useLocale } from "./useLocale";
import type { Locale } from "@/lib/locale";

export default function SiteFooter({ text }: { text: Record<Locale, string> }) {
  const pathname = usePathname() || "/";
  const locale = useLocale();
  const line = (text[locale] ?? "").trim();
  // Location line removed on request; also hides any older saved footer that still names it.
  if (pathname.startsWith("/admin") || !line || /oklahoma/i.test(line)) return null;
  return (
    <footer className="mx-auto max-w-md px-4 pb-28 pt-2 text-center md:pb-8">
      <p className="text-base font-bold text-pine">{line}</p>
    </footer>
  );
}
