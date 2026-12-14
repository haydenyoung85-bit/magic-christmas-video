import Link from "next/link";
import type { ReactNode } from "react";

/** Real rating line (live-editable: copy.<lang>.funnel.proofLine). Leading stars are painted gold. */
export function ProofLine({ text, className = "" }: { text: string; className?: string }) {
  if (!text) return null;
  const m = text.match(/^\s*([★⭐]+)\s*(.*)$/u);
  return (
    <p data-testid="proof-line" className={"text-center text-[15px] font-extrabold leading-tight text-ink/85 " + className}>
      {m ? <span aria-hidden className="mr-1 whitespace-nowrap tracking-[0.06em] text-[#E8A317]">{m[1]}</span> : null}
      <span>{m ? m[2] : text}</span>
    </p>
  );
}

/** The closers: Christmas deadline + money-back guarantee (live-editable). */
export function Closers({ deadline, guarantee, className = "", small = false }: { deadline: string; guarantee: string; className?: string; small?: boolean }) {
  if (!deadline && !guarantee) return null;
  return (
    <p data-testid="closers" className={"text-center font-bold leading-snug text-pine " + (small ? "text-[12px]" : "text-[14px]") + " " + className}>
      {deadline ? <span>{deadline}</span> : null}
      {deadline && guarantee ? <span aria-hidden> · </span> : null}
      {guarantee ? <span>{guarantee}</span> : null}
    </p>
  );
}

/** Compact head-start progress bar (starts at 20%, like a stamp card with stamps already filled). */
export function HeadStartBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div data-testid="headstart" data-pct={pct} className="space-y-1" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <div className="flex items-center justify-between gap-2 text-[12.5px] font-extrabold leading-none text-pine">
        <span className="truncate">{label}</span>
        <span data-testid="headstart-pct">{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-pine/15">
        <div className="h-full rounded-full bg-gradient-to-r from-pine to-[#2E8B57] transition-[width] duration-500 ease-out" style={{ width: pct + "%" }} />
      </div>
    </div>
  );
}

export type TierId = "photo" | "video" | "bundle";
export interface Tier { id: TierId; title: string; price: string; sub?: string; desc: string; strike?: string }

/** 3 side-by-side options; the middle (full video) carries the "Most Chosen" badge. Links on landings, radios on the preview. */
export function TierGrid({ tiers, badge, selected = "video", hrefs, onSelect, footer, layout = "grid" }: { tiers: Tier[]; badge: string; selected?: TierId; hrefs?: Partial<Record<TierId, string>>; onSelect?: (id: TierId) => void; footer?: ReactNode; layout?: "grid" | "stack" }) {
  if (layout === "stack") {
    return (
      <div className="space-y-2 pt-2" data-testid="tiers" role="radiogroup">
        {tiers.map((t) => {
          const best = t.id === "video";
          const on = selected === t.id;
          return (
            <button key={t.id} type="button" role="radio" aria-checked={on} data-tier={t.id} onClick={() => onSelect?.(t.id)}
              className={"relative flex w-full items-center gap-3 rounded-2xl border-[3px] px-3 py-3 text-left shadow-sm transition active:scale-[0.99] " + (on ? (best ? "border-berry bg-white shadow-md ring-4 ring-berry/25" : "border-pine bg-white") : "border-pine/25 bg-paper")}>
              <span aria-hidden className={"shrink-0 text-[24px] leading-none " + (on ? "text-berry" : "text-ink/25")}>{on ? "●" : "○"}</span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <b className="text-[18px] text-pine">{t.title}</b>
                  {best ? <span data-testid="most-chosen" className="rounded-full bg-berry px-2 py-0.5 text-[11px] font-extrabold text-white">{badge}</span> : null}
                </span>
                <span className="mt-0.5 block text-[14px] leading-snug text-ink/75">{t.desc}{t.sub ? " · " + t.sub : ""}</span>
              </span>
              <span className={"shrink-0 whitespace-nowrap font-heading font-semibold leading-tight " + (best ? "text-[24px] text-berry" : "text-[20px] text-ink")}>{t.price}</span>
            </button>
          );
        })}
        {footer}
      </div>
    );
  }
  return (
    <div className="space-y-1.5" data-testid="tiers">
      <div className="grid items-stretch gap-1.5 pt-3" style={{ gridTemplateColumns: "repeat(" + tiers.length + ", minmax(0, 1fr))" }}>
        {tiers.map((t) => {
          const best = t.id === "video";
          const on = selected === t.id;
          const cls = "relative flex h-full flex-col items-center rounded-2xl border-[3px] px-1 pb-2 text-center shadow-sm transition " + (best ? "pt-4 " : "pt-2.5 ") + (on ? (best ? "border-berry bg-white shadow-md ring-4 ring-berry/25 " : "border-pine bg-white ") : "border-pine/25 bg-paper ") + (best ? "-mt-1.5 " : "");
          const inner = (
            <>
              {best ? <span data-testid="most-chosen" className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-berry px-2 py-0.5 text-[11px] font-extrabold text-white shadow">{badge}</span> : null}
              <span className="text-[13.5px] font-extrabold leading-tight text-pine">{t.title}</span>
              {t.strike ? <s className="mt-0.5 text-[11px] font-bold text-ink/50">{t.strike}</s> : null}
              <span className={"whitespace-nowrap font-heading font-semibold leading-tight " + (best ? "text-[21px] text-berry" : "text-[17px] text-ink")}>{t.price}</span>
              {t.sub ? <span className="text-[10.5px] font-bold leading-tight text-pine">{t.sub}</span> : null}
              <span className="mt-1 text-[11.5px] leading-tight text-ink/75">{t.desc}</span>
              {onSelect ? <span aria-hidden className={"mt-auto pt-1.5 text-[18px] leading-none " + (on ? "text-berry" : "text-ink/25")}>{on ? "●" : "○"}</span> : null}
            </>
          );
          if (hrefs?.[t.id]) return <Link key={t.id} href={hrefs[t.id]!} data-tier={t.id} className={cls}>{inner}</Link>;
          return (
            <button key={t.id} type="button" role="radio" aria-checked={on} data-tier={t.id} onClick={() => onSelect?.(t.id)} className={cls}>
              {inner}
            </button>
          );
        })}
      </div>
      {footer}
    </div>
  );
}

/** One-tap half-price add-on box (order bump). */
export function BumpBox({ checked, onChange, title, sub, reg, add }: { checked: boolean; onChange: (v: boolean) => void; title: string; sub?: string; reg: string; add: string }) {
  return (
    <label data-testid="bump" className={"flex cursor-pointer items-start gap-2.5 rounded-2xl border-[3px] border-dashed p-2.5 text-left " + (checked ? "border-pine bg-[#EAF6EE]" : "border-berry bg-[#FFF3D6]")}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-6 w-6 shrink-0 accent-[#165B33]" data-testid="bump-toggle" />
      <span className="min-w-0 leading-snug">
        <b className="block text-[15px] text-berry-dark">{title}</b>
        <span className="mt-0.5 inline-flex items-center gap-1.5 text-[14px] font-extrabold"><s className="text-ink/50">{reg}</s><span className="rounded-full bg-pine px-2 py-0.5 text-white">+{add}</span></span>
        {sub ? <span className="mt-0.5 block text-[12.5px] text-ink/75">{sub}</span> : null}
      </span>
    </label>
  );
}
