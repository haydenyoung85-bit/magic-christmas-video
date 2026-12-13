"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLocale } from "./useLocale";
import { htmlLang, localeFromPath, tr, type Locale } from "@/lib/locale";

const LANG_COOKIE = "mcv_lang";
const CARRY_KEY = "mcv:carry";
/** Ad/attribution params carried through the funnel and across language switches. */
const CARRY_RE = /^(utm_[a-z_]+|fbclid|gclid|ttclid|msclkid|ref|src|source|campaign|ad|adset)$/i;

/** Same page in another language, keeping every query param (UTMs, fbclid...). */
function otherPath(pathname: string, search: string, to: Locale): string {
  const cur = localeFromPath(pathname);
  const base = cur ? pathname.replace(/^\/(es|pt-br|de)/, "") || "/" : pathname;
  const q = new URLSearchParams(search);
  q.delete("lang");
  let path: string;
  if (base === "/start") {
    // Ad landing pages exist for /pt-br and /de; EN/ES use the regular create page.
    path = to === "pt-br" || to === "de" ? `/${to}/start` : to === "en" ? "/create" : `/${to}/create`;
  } else if (base === "/" || base === "/create") {
    path = to === "en" ? base : base === "/" ? `/${to}` : `/${to}/create`;
  } else {
    // Other pages (processing, cancel...) keep their path and carry ?lang=
    path = base;
    if (to !== "en") q.set("lang", to);
  }
  const qs = q.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Remember an explicit language choice (cookie read by middleware.ts + localStorage). Runs on click, before navigation. */
function chooseLang(e: React.MouseEvent<HTMLAnchorElement>, lang: Locale, href: string) {
  rememberLang(lang);
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  window.location.assign(href);
}

function rememberLang(lang: Locale) {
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

/** Attribution params from this URL, merged over the ones saved earlier this session. */
function carryParams(): URLSearchParams {
  const out = new URLSearchParams();
  try {
    const saved = sessionStorage.getItem(CARRY_KEY);
    if (saved) new URLSearchParams(saved).forEach((v, k) => out.set(k, v));
  } catch {
    // ignore
  }
  try {
    new URLSearchParams(window.location.search).forEach((v, k) => {
      if (CARRY_RE.test(k)) out.set(k, v);
    });
    sessionStorage.setItem(CARRY_KEY, out.toString());
  } catch {
    // ignore
  }
  return out;
}

const LANGS: { code: Locale; label: string }[] = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "pt-br", label: "Português" },
  { code: "de", label: "Deutsch" },
];

export default function SiteHeader() {
  const pathname = usePathname() || "/";
  // Read after hydration (no useSearchParams: keeps every page static).
  const [search, setSearch] = useState("");
  useEffect(() => {
    setSearch(window.location.search.replace(/^\?/, ""));
  }, [pathname]);
  const locale = useLocale();
  const router = useRouter();
  useEffect(() => {
    document.documentElement.lang = htmlLang(locale);
  }, [locale]);

  // Keep UTMs / fbclid on every internal link click (create button, sticky button, emails back in...).
  useEffect(() => {
    carryParams();
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0) return;
      const a = (e.target as Element | null)?.closest?.("a") as HTMLAnchorElement | null;
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-no-carry")) return;
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin")) return;
      const carry = carryParams();
      let changed = false;
      carry.forEach((v, k) => {
        if (!url.searchParams.has(k)) {
          url.searchParams.set(k, v);
          changed = true;
        }
      });
      if (!changed) return;
      // Next <Link> navigates from its own href prop, so take over this click with the carried params.
      e.preventDefault();
      e.stopPropagation();
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        window.open(url.pathname + url.search + url.hash, "_blank");
        return;
      }
      router.push(url.pathname + url.search + url.hash);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  if (pathname.startsWith("/admin")) {
    return <header className="border-b-4 border-berry bg-pine"><div className="mx-auto flex min-h-[56px] max-w-md items-center px-4 font-heading text-xl font-semibold text-white">🎄 Magic Christmas Video</div></header>;
  }
  const homeBase = locale === "en" ? "/" : `/${locale}`;
  const home = otherPath(homeBase, search, locale);
  return (
    <header className="border-b-4 border-berry bg-pine">
      <div className="mx-auto flex min-h-[52px] max-w-md items-center justify-between gap-1.5 px-2">
        <Link href={home} className="flex min-w-0 shrink items-center gap-1 whitespace-nowrap font-heading text-[13px] font-semibold leading-tight text-white sm:text-xl">
          <span aria-hidden>🎄</span>
          <span className="truncate">{tr(locale, "Magic Christmas Video", "Video de Navidad", "Vídeo Mágico de Natal", "Magisches Weihnachtsvideo")}</span>
        </Link>
        <nav aria-label={tr(locale, "Language", "Idioma", "Idioma", "Sprache")} className="flex shrink-0 items-center rounded-full bg-white/15 p-0.5 text-[11px] font-bold sm:text-sm">
          {LANGS.map((l) => {
            const href = otherPath(pathname, search, l.code);
            const on = locale === l.code;
            return (
              <Link
                key={l.code}
                href={href}
                hrefLang={htmlLang(l.code)}
                lang={htmlLang(l.code)}
                onClick={(e) => chooseLang(e, l.code, href)}
                prefetch={false}
                data-no-carry=""
                aria-current={on ? "true" : undefined}
                className={`rounded-full px-[7px] py-1 ${on ? "bg-white text-pine" : "text-white"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
