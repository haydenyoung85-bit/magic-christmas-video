"use client";

import { useEffect, useState } from "react";
import type { SiteConfig } from "@/lib/site-config-shared";

type Audit = { at: number; action: string; summary: string };
const LANGS = [["en", "EN"], ["es", "ES"], ["pt-br", "PT-BR"], ["de", "DE"]] as const;
const TOGGLES: [keyof SiteConfig["toggles"], string][] = [
  ["showTicker", "Ticker"], ["showPhotoEntry", "Photo entry ($ photo option, PT-BR)"], ["showWhatsAppField", "WhatsApp field (PT-BR)"],
  ["showSnow", "Falling snow"], ["showAnnouncement", "Announcement banner"], ["showHeroNames", "Animated hero names"], ["showSlider", "Before/after slider"],
  ["showCarousel", "Examples carousel"], ["showSteps", "3-step visual"], ["showFaq", "FAQ"], ["showStickyCta", "Sticky mobile CTA"], ["showUrgency", "Christmas countdown"],
];
const COPY: [string, string][] = [["funnel.proofLine", "5-star proof line (under main button)"], ["funnel.deadlineLine", "Deadline closer"], ["funnel.guaranteeLine", "Guarantee closer"], ["funnel.emotionLine", "Emotional subhead"], ["home.title", "Headline"], ["home.sub", "Subheadline"], ["home.cta", "Main button"], ["home.sticky", "Sticky button"], ["announcement", "Announcement text"], ["create.title", "/create heading"], ["create.seePreview", "/create generate button"], ["seo.title", "SEO title"], ["seo.description", "SEO description"]];
const fmt = (ts: number) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(ts));

const api = () => { const k = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("key") : null; return "/api/admin/config" + (k ? "?key=" + encodeURIComponent(k) : ""); };

function getPath(o: unknown, p: string): string { return String(p.split(".").reduce<unknown>((a, k) => (a as Record<string, unknown>)?.[k], o) ?? ""); }
function setPath<T>(o: T, p: string, v: unknown): T {
  const c = structuredClone(o) as Record<string, unknown>; const ks = p.split("."); let cur = c;
  for (const k of ks.slice(0, -1)) cur = cur[k] as Record<string, unknown>;
  cur[ks[ks.length - 1]] = v; return c as T;
}

export default function AdminConfigEditor() {
  const [cfg, setCfg] = useState<SiteConfig | null>(null);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [raw, setRaw] = useState("");
  const [rawErr, setRawErr] = useState<string | null>(null);
  const [lang, setLang] = useState<"en" | "es" | "pt-br" | "de">("en");

  async function load() {
    const r = await fetch(api(), { cache: "no-store" });
    if (!r.ok) return setMsg({ ok: false, text: "Could not load config (" + r.status + ")" });
    const j = await r.json(); setCfg(j.config); setAudit(j.audit ?? []); setRaw(JSON.stringify(j.config, null, 2));
  }
  useEffect(() => { void load(); }, []);

  async function post(body: unknown, label: string) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(api(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, text: (j.errors ?? [j.error ?? "Save failed"]).join(" · ") }); return; }
      setCfg(j.config); setAudit(j.audit ?? []); setRaw(JSON.stringify(j.config, null, 2));
      setMsg({ ok: true, text: label + " — live on the site within seconds." + (j.changed ? " Changed: " + (j.changed.slice(0, 6).join(", ") || "nothing") : "") });
    } finally { setBusy(false); }
  }

  if (!cfg) return <section className="card !p-4">Loading site settings…{msg && <p className="text-berry">{msg.text}</p>}</section>;
  const money = (cents: number) => (cents / 100).toFixed(2);
  const priceInput = (cur: "usd" | "usdEs" | "brl" | "eur", k: keyof SiteConfig["prices"]["usd"], label: string) => (
    <label className="block text-sm font-bold">{label}
      <input type="number" step="0.01" min="0.5" className="field !min-h-[40px] !text-base" defaultValue={money(cfg.prices[cur][k])} key={cur + k + cfg.prices[cur][k]}
        onChange={(e) => setCfg(setPath(cfg, "prices." + cur + "." + k, Math.round(parseFloat(e.target.value || "0") * 100)))} />
    </label>
  );

  return (
    <section className="card !p-4 space-y-4" data-testid="site-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-semibold text-pine">Site settings (live, no deploy)</h2>
        <button type="button" disabled={busy} onClick={() => void post({ config: cfg, source: "form" }, "Saved")} className="btn btn-green !min-h-[44px] !w-auto !px-5 !text-lg" data-testid="save-config">{busy ? "Saving…" : "Save changes"}</button>
      </div>
      {msg && <p role="status" className={"rounded-xl border-2 p-2 font-bold " + (msg.ok ? "border-pine text-pine" : "border-berry text-berry")}>{msg.text}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="font-bold text-berry">Prices · EN/US (USD)</h3>
          <div className="grid grid-cols-2 gap-2">{priceInput("usd", "video", "Video $")}{priceInput("usd", "photo", "Photo only $")}{priceInput("usd", "bundleAddOn", "2nd video add-on $")}{priceInput("usd", "upgrade", "Photo→video upgrade $")}</div>
          <h3 className="font-bold text-berry">Prices · ES (USD)</h3>
          <div className="grid grid-cols-2 gap-2">{priceInput("usdEs", "video", "Video $")}{priceInput("usdEs", "photo", "Photo only $")}{priceInput("usdEs", "bundleAddOn", "2nd video add-on $")}{priceInput("usdEs", "upgrade", "Photo→video upgrade $")}</div>
          <h3 className="font-bold text-berry">Prices · PT-BR (R$)</h3>
          <div className="grid grid-cols-2 gap-2">{priceInput("brl", "video", "Vídeo R$")}{priceInput("brl", "photo", "Foto R$")}{priceInput("brl", "bundleAddOn", "2º vídeo R$")}{priceInput("brl", "upgrade", "Upgrade R$")}</div>
          <h3 className="font-bold text-berry">Prices · DE (EUR)</h3>
          <div className="grid grid-cols-2 gap-2">{priceInput("eur", "video", "Video €")}{priceInput("eur", "photo", "Foto €")}{priceInput("eur", "bundleAddOn", "2. Video €")}{priceInput("eur", "upgrade", "Upgrade €")}</div>
          <label className="block text-sm font-bold">DE crossed-out anchor price € (display only)
            <input type="number" step="0.01" min="0.5" className="field !min-h-[40px] !text-base" defaultValue={money(cfg.prices.anchorEur)} key={"anchor" + cfg.prices.anchorEur} data-testid="anchor-eur"
              onChange={(e) => setCfg(setPath(cfg, "prices.anchorEur", Math.round(parseFloat(e.target.value || "0") * 100)))} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm font-bold">Pix discount %
              <input type="number" min="0" max="50" className="field !min-h-[40px] !text-base" value={cfg.prices.pixDiscountPct} onChange={(e) => setCfg(setPath(cfg, "prices.pixDiscountPct", Number(e.target.value)))} data-testid="pix-pct" />
            </label>
            <label className="flex items-center gap-2 pt-5 text-sm font-bold"><input type="checkbox" checked={cfg.prices.absorbPixIof} onChange={(e) => setCfg(setPath(cfg, "prices.absorbPixIof", e.target.checked))} /> We absorb Pix IOF</label>
          </div>
          <h3 className="font-bold text-berry">/pt-br/start ad offer &amp; Pix help</h3>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm font-bold">/pt-br/start vídeo no Pix R$
              <input type="number" step="0.01" min="5" className="field !min-h-[40px] !text-base" defaultValue={money(cfg.prices.startPixBrl)} key={"start" + cfg.prices.startPixBrl} data-testid="start-pix-price"
                onChange={(e) => setCfg(setPath(cfg, "prices.startPixBrl", Math.round(parseFloat(e.target.value || "0") * 100)))} />
            </label>
            <label className="block text-sm font-bold">Pix recovery after (min)
              <input type="number" min="10" className="field !min-h-[40px] !text-base" value={cfg.settings.pixRecoveryMinutes} onChange={(e) => setCfg(setPath(cfg, "settings.pixRecoveryMinutes", Number(e.target.value)))} />
            </label>
          </div>
          <label className="block text-sm font-bold">Support WhatsApp (55 + DDD + número; empty = e-mail help sheet)
            <input className="field !min-h-[40px] !text-base" placeholder="5511999999999" value={cfg.settings.supportWhatsapp} data-testid="support-wa" onChange={(e) => setCfg(setPath(cfg, "settings.supportWhatsapp", e.target.value.replace(/\D/g, "")))} />
          </label>
        </div>
        <div className="space-y-2">
          <h3 className="font-bold text-berry">Sections on/off</h3>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {TOGGLES.map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={cfg.toggles[k]} onChange={(e) => setCfg(setPath(cfg, "toggles." + k, e.target.checked))} />{label}</label>
            ))}
          </div>
          <label className="block text-sm font-bold">Ticker text<input className="field !min-h-[40px] !text-base" value={cfg.settings.tickerText} onChange={(e) => setCfg(setPath(cfg, "settings.tickerText", e.target.value))} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm font-bold">Meta Pixel ID<input className="field !min-h-[40px] !text-base" placeholder="built-in" value={cfg.settings.metaPixelId} onChange={(e) => setCfg(setPath(cfg, "settings.metaPixelId", e.target.value.trim()))} /></label>
            <label className="block text-sm font-bold">Reminder email delay (min)<input type="number" className="field !min-h-[40px] !text-base" value={cfg.settings.abandonedDelayMinutes} onChange={(e) => setCfg(setPath(cfg, "settings.abandonedDelayMinutes", Number(e.target.value)))} /></label>
          </div>
          <label className="block text-sm font-bold">Watermark text<input className="field !min-h-[40px] !text-base" value={cfg.settings.watermarkText} onChange={(e) => setCfg(setPath(cfg, "settings.watermarkText", e.target.value))} /></label>
          <div className="flex flex-wrap gap-2">
            {(["pine", "berry", "gold", "cream", "ink"] as const).map((k) => (
              <label key={k} className="flex items-center gap-1 text-sm font-bold"><input type="color" value={cfg.theme[k]} onChange={(e) => setCfg(setPath(cfg, "theme." + k, e.target.value))} />{k}</label>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-berry">Headlines &amp; buttons</h3>
          {LANGS.map(([l, label]) => (
            <button key={l} type="button" onClick={() => setLang(l)} className={"rounded-full border-2 px-3 py-0.5 text-sm font-bold " + (lang === l ? "border-pine bg-pine text-white" : "border-pine text-pine")}>{label}</button>
          ))}
        </div>
        <p className="text-xs text-ink/60">Price placeholders work anywhere: {"{video} {photo} {upgrade} {secondVideo} {bundleTotal} {pixPct}"}</p>
        <div className="grid gap-2 md:grid-cols-2">
          {COPY.map(([p, label]) => (
            <label key={lang + p} className="block text-sm font-bold">{label}
              <textarea rows={p.endsWith("sub") || p.endsWith("description") ? 2 : 1} className="field !min-h-[40px] !text-base" value={getPath(cfg.copy[lang], p)} onChange={(e) => setCfg({ ...cfg, copy: { ...cfg.copy, [lang]: setPath(cfg.copy[lang], p, e.target.value) } })} />
            </label>
          ))}
        </div>
        <label className="block text-sm font-bold">Custom CSS (applies site-wide)
          <textarea rows={3} className="field !min-h-[60px] font-mono !text-sm" value={cfg.theme.customCss} onChange={(e) => setCfg(setPath(cfg, "theme.customCss", e.target.value))} />
        </label>
      </div>

      <details className="rounded-xl border-2 border-gold/60 p-3">
        <summary className="cursor-pointer font-bold text-pine">Raw JSON (Advanced) — every setting, every page&apos;s copy</summary>
        <p className="mt-2 text-sm text-ink/70">Copy to Muse, paste back a full config, then Save JSON. Invalid JSON is never saved.</p>
        <textarea data-testid="raw-json" rows={18} spellCheck={false} className="field mt-2 font-mono !text-xs" value={raw} onChange={(e) => { setRaw(e.target.value); try { JSON.parse(e.target.value); setRawErr(null); } catch (err) { setRawErr(String((err as Error).message)); } }} />
        {rawErr && <p className="text-sm font-bold text-berry">JSON error: {rawErr}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={busy || !!rawErr} onClick={() => void post({ config: JSON.parse(raw), source: "raw-json" }, "JSON saved")} className="rounded-xl bg-pine px-4 py-2 font-bold text-white disabled:opacity-50">Save JSON</button>
          <button type="button" onClick={() => { void navigator.clipboard.writeText(raw); setMsg({ ok: true, text: "JSON copied — paste it to Muse." }); }} className="rounded-xl border-2 border-pine px-4 py-2 font-bold text-pine">Copy JSON</button>
          <button type="button" disabled={busy} onClick={() => { if (confirm("Reset ALL site settings to defaults? (A backup is kept.)")) void post({ action: "reset" }, "Reset to defaults"); }} className="rounded-xl border-2 border-berry px-4 py-2 font-bold text-berry">Reset to Defaults</button>
        </div>
      </details>

      <details className="rounded-xl border-2 border-gold/60 p-3">
        <summary className="cursor-pointer font-bold text-pine">Audit log ({audit.length})</summary>
        <ul className="mt-2 space-y-1 text-sm">
          {audit.map((a, i) => <li key={i}><b>{fmt(a.at)}</b> · {a.action} · <span className="text-ink/70">{a.summary}</span></li>)}
        </ul>
      </details>
    </section>
  );
}
