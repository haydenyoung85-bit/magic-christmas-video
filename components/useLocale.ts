"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { localeFromPath, toLocale, type Locale } from "@/lib/locale";

/** Language from the path (/es, /pt-br), or from ?lang=es|pt-br on pages without a prefix (processing, cancel). */
export function useLocale(): Locale {
  const pathname = usePathname() || "/";
  const byPath = localeFromPath(pathname);
  const [lang, setLang] = useState<Locale>(byPath ?? "en");
  useEffect(() => {
    if (byPath) return setLang(byPath);
    try {
      setLang(toLocale(new URLSearchParams(window.location.search).get("lang")));
    } catch {
      setLang("en");
    }
  }, [pathname, byPath]);
  return byPath ?? lang;
}
