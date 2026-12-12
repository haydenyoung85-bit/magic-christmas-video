"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/locale";

const KEY = "mcv:exitReminderShown";

/**
 * One gentle reminder if the visitor looks like they are leaving /create before seeing a preview.
 * Desktop: mouse leaves through the top of the window. Phones: a fast scroll back up to the top
 * (reaching for the address bar / back). Never a browser "leave page" dialog. Once per visit.
 */
export default function ExitReminder({ locale, disabled, onPreview }: { locale: Locale; disabled: boolean; onPreview: () => void }) {
  const [open, setOpen] = useState(false);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  useEffect(() => {
    let armed = false;
    const armTimer = setTimeout(() => (armed = true), 6000);
    function shown(): boolean {
      try {
        return sessionStorage.getItem(KEY) === "1";
      } catch {
        return false;
      }
    }
    function trigger() {
      if (!armed || disabledRef.current || shown()) return;
      try {
        sessionStorage.setItem(KEY, "1");
      } catch {
        // ignore
      }
      setOpen(true);
    }
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget && e.clientY <= 4) trigger();
    };
    let lastY = window.scrollY;
    let lastT = Date.now();
    let maxY = 0;
    const onScroll = () => {
      const y = window.scrollY;
      const t = Date.now();
      maxY = Math.max(maxY, y);
      const speed = (lastY - y) / Math.max(1, t - lastT); // px per ms, upward
      if (maxY > 500 && y < 80 && speed > 1.5 && window.matchMedia("(pointer: coarse)").matches) trigger();
      lastY = y;
      lastT = t;
    };
    document.addEventListener("mouseout", onOut);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(armTimer);
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  if (!open) return null;
  const es = locale === "es";
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]" role="dialog" aria-live="polite" aria-label={es ? "Recordatorio" : "Reminder"}>
      <div className="mx-auto max-w-md rounded-3xl border-2 border-gold bg-paper p-4 text-center shadow-[0_-4px_20px_rgba(0,0,0,0.18)]">
        <p className="text-3xl" aria-hidden>🎄</p>
        <p className="font-heading text-xl font-semibold text-pine">
          {es ? "Tu vista previa gratis toma 30 segundos — mírala antes de decidir." : "Your free preview takes 30 seconds — see it before you decide."}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setOpen(false); onPreview(); }} className="btn btn-red !min-h-[52px] !text-lg">
            {es ? "Ver mi vista previa" : "See my preview"}
          </button>
          <button type="button" onClick={() => setOpen(false)} className="btn btn-light !min-h-[52px] !text-lg">
            {es ? "Ahora no" : "Not now"}
          </button>
        </div>
      </div>
    </div>
  );
}
