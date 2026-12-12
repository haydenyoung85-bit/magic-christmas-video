"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Mobile-only "Create My Video" bar. Hidden while the hero or final Create button is on screen. */
export default function StickyCreateButton({ href = "/create", label = "Create My Video" }: { href?: string; label?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const targets = ["hero-cta", "final-cta"]
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (targets.length === 0 || typeof IntersectionObserver === "undefined") {
      setShow(true);
      return;
    }
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      setShow(visible.size === 0);
    });
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t-2 border-gold bg-paper/95 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.15)] backdrop-blur transition-transform duration-200 md:hidden ${
        show ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
    >
      <Link href={href} tabIndex={show ? 0 : -1} className="btn btn-red !min-h-[64px] !text-2xl">
        {label}
      </Link>
    </div>
  );
}
