"use client";

import { usePathname } from "next/navigation";
import { useLocale } from "./useLocale";

export default function SiteFooter() {
  const pathname = usePathname() || "/";
  const locale = useLocale();
  if (pathname.startsWith("/admin")) return null;
  return (
    <footer className="mx-auto max-w-md px-4 pb-28 pt-2 text-center md:pb-8">
      <p className="text-base font-bold text-pine">
        {locale === "es" ? "Hecho con cariño en Oklahoma" : "Made with love in Oklahoma"} <span aria-hidden>❤️</span>
      </p>
    </footer>
  );
}
