"use client";

import { useRef, useState } from "react";

/** Drag-to-compare slider. Pointer events: works with touch (vertical scroll still works) and mouse. */
export default function BeforeAfterSlider({
  before,
  after,
  beforeLabel,
  afterLabel,
  hint,
  alt,
}: {
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
  hint: string;
  alt: string;
}) {
  const [pos, setPos] = useState(50);
  const [touched, setTouched] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  function moveTo(clientX: number) {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width <= 0) return;
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  }

  return (
    <div className="mx-auto w-full max-w-[320px]">
      <div
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label={alt}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        data-testid="ba-slider"
        className="relative aspect-[4/5] w-full cursor-ew-resize select-none overflow-hidden rounded-3xl border-4 border-gold bg-pine shadow-lg outline-none focus-visible:ring-4 focus-visible:ring-berry"
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => {
          dragging.current = true;
          setTouched(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          moveTo(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging.current) moveTo(e.clientX);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setPos((p) => Math.max(0, p - 5));
          else if (e.key === "ArrowRight") setPos((p) => Math.min(100, p + 5));
          else return;
          setTouched(true);
          e.preventDefault();
        }}
      >
        {/* After (cartoon) underneath, before (photo) clipped on top. Bottom-anchored crop. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={after} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover object-bottom" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={before}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover object-bottom"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        />
        <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-0.5 text-sm font-extrabold text-pine">{beforeLabel}</span>
        <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-berry px-2.5 py-0.5 text-sm font-extrabold text-white">{afterLabel}</span>
        <div className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-white shadow-[0_0_6px_rgba(0,0,0,0.5)]" style={{ left: `${pos}%` }}>
          <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-berry text-lg font-extrabold text-white shadow-lg">↔</div>
        </div>
      </div>
      <p className={`mt-2 text-center text-base font-bold text-pine transition-opacity ${touched ? "opacity-50" : ""}`}>{hint}</p>
    </div>
  );
}
