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

const LANG_COOKIE = "mcv_lang";

/** Remember an explicit language choice (cookie read by middleware.ts + localStorage). Runs on click, before navigation. */
function chooseLang(e: React.MouseEvent<HTMLAnchorElement>, lang: "en" | "es", href: string) {
  rememberLang(lang);
  // Plain modifier-clicks (new tab etc.) keep default behavior. Otherwise do a full navigation so a
  // prefetched/cached redirect from before the cookie changed can never bounce the visitor back.
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  window.location.assign(href);
}

function rememberLang(lang: "en" | "es") {
  try {
    document.cookie = LANG_COOKIE + "=" + lang + "; path=/; max-age=31536000; SameSite=Lax";
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(LANG_COOKIE, lang);
  } catch {
    // ignore
  }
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
          <span aria-hidden>🎄</span> {locale === "es" ? "Video Mágico de Navidad" : "Magic Christmas Video"}
        </Link>
        <nav aria-label={locale === "es" ? "Idioma" : "Language"} className="flex shrink-0 items-center rounded-full bg-white/15 p-0.5 text-[13px] font-bold sm:text-sm">
          <Link
            href={otherPath(pathname, "en")}
            hrefLang="en"
            onClick={(e) => chooseLang(e, "en", otherPath(pathname, "en"))}
            prefetch={false}
            aria-current={locale === "en" ? "true" : undefined}
            className={`rounded-full px-2 py-1 ${locale === "en" ? "bg-white text-pine" : "text-white"}`}
          >
            English
          </Link>
          <Link
            href={otherPath(pathname, "es")}
            hrefLang="es"
            onClick={(e) => chooseLang(e, "es", otherPath(pathname, "es"))}
            prefetch={false}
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
