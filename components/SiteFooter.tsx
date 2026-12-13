"use client";

import { usePathname } from "next/navigation";
import { useLocale } from "./useLocale";
import type { Locale } from "@/lib/locale";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@magicchristmasvideo.shop";
const GUARANTEE: Record<Locale, string> = {
  en: "🛡️ 14-day money-back guarantee",
  es: "🛡️ Garantía de devolución de 14 días",
  "pt-br": "🛡️ Garantia de 14 dias ou seu dinheiro de volta",
  de: "🛡️ 14 Tage Geld-zurück-Garantie",
};
const HELP: Record<Locale, string> = { en: "Help", es: "Ayuda", "pt-br": "Ajuda", de: "Hilfe" };

export default function SiteFooter({ text }: { text: Record<Locale, string> }) {
  const pathname = usePathname() || "/";
  const locale = useLocale();
  if (pathname.startsWith("/admin")) return null;
  const line = (text[locale] ?? "").trim();
  return (
    <footer className="mx-auto max-w-md space-y-0.5 px-4 pb-28 pt-2 text-center md:pb-8" data-testid="site-footer">
      <p className="text-base font-bold text-pine">Magic Christmas Video 🎄</p>
      {/* Any saved footer line is shown too, unless it is an older one that names a location. */}
      {line && !/oklahoma/i.test(line) ? <p className="text-[14px] font-bold text-pine">{line}</p> : null}
      <p className="text-[14px] text-ink/80">{GUARANTEE[locale]}</p>
      <p className="text-[14px] text-ink/80">
        {HELP[locale]}: <a href={`mailto:${SUPPORT}`} className="font-bold text-pine underline underline-offset-2">{SUPPORT}</a>
      </p>
    </footer>
  );
}
