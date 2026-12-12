"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/locale";

/** Spanish when the path is under /es, or when ?lang=es is on the URL (processing pages). */
export function useLocale(): Locale {
  const pathname = usePathname() || "/";
  const byPath: Locale = pathname === "/es" || pathname.startsWith("/es/") ? "es" : "en";
  const [lang, setLang] = useState<Locale>(byPath);
  useEffect(() => {
    if (byPath === "es") return setLang("es");
    try {
      setLang(new URLSearchParams(window.location.search).get("lang") === "es" ? "es" : "en");
    } catch {
      setLang("en");
    }
  }, [pathname, byPath]);
  return byPath === "es" ? "es" : lang;
}
