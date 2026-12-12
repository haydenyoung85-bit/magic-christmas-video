"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useLocale } from "./useLocale";

function otherPath(pathname: string, to: "en" | "es"): string {
  const isEs = pathname === "/es" || pathname.startsWith("/es/");
  const base = isEs ? pathname.replace(/^\/es/, "") || "/" : pathname;
  if (base === "/" || base === "/create") return to === "es" ? (base === "/" ? "/es" : "/es/create") : base;
  // Other pages (processing, cancel...) keep their path and carry ?lang=
  return to === "es" ? `${base}?lang=es` : base;
}

export default function SiteHeader() {
  const pathname = usePathname() || "/";
  const locale = useLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  if (pathname.startsWith("/admin")) {
    return <header className="border-b-4 border-berry bg-pine"><div className="mx-auto flex min-h-[56px] max-w-md items-center px-4 font-heading text-xl font-semibold text-white">🎄 Magic Christmas Video</div></header>;
  }
  const home = locale === "es" ? "/es" : "/";
  return (
    <header className="border-b-4 border-berry bg-pine">
      <div className="mx-auto flex min-h-[56px] max-w-md items-center justify-between gap-2 px-3">
        <Link href={home} className="flex min-w-0 items-center gap-1.5 whitespace-nowrap font-heading text-[15px] font-semibold leading-tight text-white sm:text-xl">
          <span aria-hidden>🎄</span> Magic Christmas Video
        </Link>
        <nav aria-label={locale === "es" ? "Idioma" : "Language"} className="flex shrink-0 items-center rounded-full bg-white/15 p-0.5 text-[13px] font-bold sm:text-sm">
          <Link
            href={otherPath(pathname, "en")}
            hrefLang="en"
            aria-current={locale === "en" ? "true" : undefined}
            className={`rounded-full px-2 py-1 ${locale === "en" ? "bg-white text-pine" : "text-white"}`}
          >
            English
          </Link>
          <Link
            href={otherPath(pathname, "es")}
            hrefLang="es"
            aria-current={locale === "es" ? "true" : undefined}
            className={`rounded-full px-2 py-1 ${locale === "es" ? "bg-white text-pine" : "text-white"}`}
          >
            Español
          </Link>
        </nav>
      </div>
    </header>
  );
}
