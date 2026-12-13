"use client";

import { useEffect, useRef, useState } from "react";
import { checkPhotoClient, isEmail } from "@/lib/validate";
import FunnelTracker, { trackFunnel } from "@/components/FunnelTracker";
import ChristmasLoader from "@/components/ChristmasLoader";
import ExitReminder from "@/components/ExitReminder";
import { pixelTrack, pixelTrackCustom } from "@/lib/pixel";
import { currencyFor, qLang, type Locale } from "@/lib/locale";
import type { Pay } from "@/lib/ptbr";
import { CREATE_T } from "@/lib/copy-create";
import { DEFAULT_CONFIG, fill, priceTable, priceVars, publicConfig, quote, type PublicConfig, type SiteConfig } from "@/lib/site-config-shared";
import { normalizeWhatsapp } from "@/lib/whatsapp";
import PtTrustLines from "@/components/PtTrustLines";

const MAX_NAMES = 3;
const MAX_MESSAGE = 120;

type SavedPreview = { previewId: string; previewUrl: string; names: string; email: string };


/** Shrink the photo on the phone before upload (max 1024 px, JPEG). Falls back to the original file. */
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

export default function CreateForm({ locale, config }: { locale: Locale; config?: PublicConfig }) {
  const cfgP = config ?? publicConfig(DEFAULT_CONFIG, locale);
  // Pricing helpers only need prices; the rest of SiteConfig is not used here.
  const cfgFull = { ...DEFAULT_CONFIG, prices: cfgP.prices, toggles: cfgP.toggles } as SiteConfig;
  const vars = priceVars(cfgFull, locale);
  const t = Object.fromEntries(Object.entries({ ...(CREATE_T[locale] as Record<string, string>), ...cfgP.copy.create }).map(([k, v]) => [k, fill(v, vars)])) as Record<string, string>;
  const showWa = cfgP.toggles.showWhatsAppField;
  const showPhotoEntry = cfgP.toggles.showPhotoEntry;
  const ptQuote = (product: "video" | "photo" | "upgrade", b: boolean, p: Pay) => quote(cfgFull, product, b, p);
  const pixTag = fill(t.pixBadge ?? "", vars);
  const trustItems = cfgP.copy.trustLines.map((x) => fill(x, vars));
  const STORE_KEY = locale === "en" ? "mcv:lastPreview" : `mcv:lastPreview:${locale}`;
  const PRICE = priceTable(cfgFull, locale);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [names, setNames] = useState<string[]>([""]);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState("");
  const [sample, setSample] = useState(false);
  const [bundle, setBundle] = useState(false);
  const isPt = locale === "pt-br";
  const [pay, setPay] = useState<Pay>("pix");
  const [whatsapp, setWhatsapp] = useState("");
  // Free preview step
  const [cartoon, setCartoon] = useState<SavedPreview | null>(null);
  const [makingPreview, setMakingPreview] = useState(false);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);
  // Second video (already paid) mode
  const [bonus, setBonus] = useState<{ id: string; token: string; state: "checking" | "ok" | "used" | "invalid"; orderId?: string } | null>(null);
  const shownRef = useRef<string | null>(null);
  const [msgOpen, setMsgOpen] = useState(false);
  const [pulse, setPulse] = useState(false);
  const pulsedRef = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  // Sticky buy bar on the preview result: only shown once the inline Buy button scrolls out of view.
  const buyBtnRef = useRef<HTMLButtonElement>(null);
  const [buyOffscreen, setBuyOffscreen] = useState(false);

  useEffect(() => {
    // /create?admin=<secret> skips payment (the server checks the secret).
    const q = new URLSearchParams(window.location.search);
    setAdmin(q.get("admin") ?? "");
    setSample(q.get("sample") === "1");
    const b = q.get("bonus");
    const tok = q.get("token");
    if (b && tok) {
      setBonus({ id: b, token: tok, state: "checking" });
      fetch(`/api/bonus?bonus=${encodeURIComponent(b)}&token=${encodeURIComponent(tok)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { ok?: boolean; orderId?: string }) =>
          setBonus({ id: b, token: tok, state: d.ok ? "ok" : d.orderId ? "used" : "invalid", orderId: d.orderId }),
        )
        .catch(() => setBonus({ id: b, token: tok, state: "ok" }));
      return;
    }
    // Refreshing the page brings back the preview we already made, without making it again.
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null") as SavedPreview | null;
      if (saved?.previewId && saved.previewUrl) {
        setCartoon(saved);
        if (saved.names) setNames(saved.names.split(" | ").slice(0, MAX_NAMES));
        if (saved.email) setEmail(saved.email);
      }
    } catch {
      // ignore
    }
  }, [STORE_KEY]);

  useEffect(() => {
    if (!photo) return setPreview(null);
    const url = URL.createObjectURL(photo);
    setPreview(url);
    setPreviewFailed(false);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  // Gentle one-time pulse on the preview button if a photo sits uploaded for 20 seconds.
  const waitingForPreview = !!photo && !cartoon && !fallbackNote && !makingPreview && !bonus;
  useEffect(() => {
    if (!waitingForPreview || pulsedRef.current) return;
    let clear: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      pulsedRef.current = true;
      setPulse(true);
      clear = setTimeout(() => setPulse(false), 2200);
    }, 20000);
    return () => {
      clearTimeout(timer);
      if (clear) clearTimeout(clear);
    };
  }, [waitingForPreview, photo]);

  const resultShowing = !!cartoon && !bonus;
  useEffect(() => {
    const el = buyBtnRef.current;
    if (!resultShowing || !el || typeof IntersectionObserver === "undefined") {
      setBuyOffscreen(false);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setBuyOffscreen(!entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [resultShowing]);

  function focusField(el: HTMLInputElement | null) {
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }

  function clearCartoon() {
    setCartoon(null);
    setFallbackNote(null);
    try {
      sessionStorage.removeItem(STORE_KEY);
    } catch {
      // ignore
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const problem = checkPhotoClient(f, locale);
    if (problem) {
      setPhoto(null);
      setError(problem);
      return;
    }
    setError(null);
    setPhoto(f);
    clearCartoon();
    if (!bonus) trackFunnel("photo_uploaded", locale);
  }

  function checkDetails(needPhoto: boolean, needEmail = false): string[] | null {
    const cleanNames = names.map((n) => n.trim()).filter(Boolean);
    if (needPhoto && !photo && !cartoon) {
      setError(t.errPhoto);
      return null;
    }
    if (cleanNames.length === 0) {
      setError(t.errName);
      return null;
    }
    if ((needEmail || email.trim()) && !isEmail(email.trim())) {
      setError(t.errEmail);
      return null;
    }
    setError(null);
    return cleanNames;
  }

  async function makePreview() {
    if (busy || makingPreview) return;
    const cleanNames = checkDetails(true);
    if (!cleanNames || !photo) {
      if (photo && names.every((n) => !n.trim())) focusField(nameRef.current);
      return;
    }
    setPulse(false);
    setMakingPreview(true);
    setFallbackNote(null);
    try {
      const small = await shrinkPhoto(photo);
      const fd = new FormData();
      fd.append("photo", small, "photo.jpg");
      cleanNames.forEach((n) => fd.append("names", n));
      if (email.trim()) fd.append("email", email.trim());
      fd.append("locale", locale);
      if (admin) fd.append("admin", admin);
      if (admin && sample) fd.append("sample", "1");
      const res = await fetch("/api/preview", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.previewId && data.previewUrl) {
        const saved: SavedPreview = {
          previewId: data.previewId,
          previewUrl: data.previewUrl,
          names: cleanNames.join(" | "),
          email: email.trim(),
        };
        setCartoon(saved);
        window.scrollTo({ top: 0, behavior: "smooth" });
        try {
          sessionStorage.setItem(STORE_KEY, JSON.stringify(saved));
        } catch {
          // ignore
        }
      } else if (data.fallbackCheckout) {
        setFallbackNote(data.error || t.noPreview);
      } else {
        setError(data.error || t.errGeneric);
      }
    } catch {
      setFallbackNote(t.noPreview);
    } finally {
      setMakingPreview(false);
    }
  }

  async function goToCheckout(product: "video" | "photo" = "video", payOverride?: Pay) {
    if (busy || makingPreview) return;
    const cleanNames = checkDetails(false);
    if (!cleanNames) return;
    if (isPt && whatsapp.trim() && !normalizeWhatsapp(whatsapp)) {
      setError(t.waInvalid);
      return;
    }
    if (!photo && !cartoon) return setError(t.errPhoto);
    setBusy(true);
    try {
      const fd = new FormData();
      if (photo && !cartoon) fd.append("photo", photo);
      if (cartoon) fd.append("previewId", cartoon.previewId);
      cleanNames.forEach((n) => fd.append("names", n));
      fd.append("message", message.trim());
      fd.append("email", email.trim());
      fd.append("locale", locale);
      fd.append("product", product);
      if (isPt) {
        fd.append("pay", payOverride ?? pay);
        if (whatsapp.trim()) fd.append("whatsapp", whatsapp.trim());
      }
      if (product === "video" && bundle) fd.append("bundle", "1");
      if (admin) fd.append("admin", admin);
      if (admin && sample) fd.append("sample", "1");
      const res = await fetch("/api/checkout", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error || t.errGeneric);
        setBusy(false);
        return;
      }
      const value = typeof data.value === "number" ? data.value : isPt ? ptQuote(product, bundle, payOverride ?? pay).cents / 100 : product === "photo" ? PRICE.photo / 100 : (PRICE.video + (bundle ? PRICE.bundleAddOn : 0)) / 100;
      pixelTrack("InitiateCheckout", { value, currency: currencyFor(locale).toUpperCase(), content_name: product === "photo" ? "Photo" : bundle ? "Video bundle" : "Video", language: locale });
      // Give the pixel a moment to send before leaving the page.
      setTimeout(() => {
        window.location.href = data.url;
      }, 250);
    } catch {
      setError(t.errNet);
      setBusy(false);
    }
  }

  async function redeemBonus() {
    if (busy || !bonus) return;
    const cleanNames = checkDetails(true, false);
    if (!cleanNames || !photo) return;
    setBusy(true);
    try {
      const small = await shrinkPhoto(photo);
      const fd = new FormData();
      fd.append("photo", small, "photo.jpg");
      cleanNames.forEach((n) => fd.append("names", n));
      fd.append("message", message.trim());
      fd.append("bonus", bonus.id);
      fd.append("token", bonus.token);
      const res = await fetch("/api/bonus", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error || t.errGeneric);
        setBusy(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError(t.errNet);
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (bonus) void redeemBonus();
    else if (cartoon || fallbackNote) void goToCheckout();
    else void makePreview();
  }

  function onPreviewShown() {
    if (!cartoon || shownRef.current === cartoon.previewId) return;
    shownRef.current = cartoon.previewId;
    trackFunnel("preview_shown", locale);
    pixelTrackCustom("PreviewGenerated", { language: locale });
  }

  if (bonus && bonus.state !== "ok" && bonus.state !== "checking") {
    return (
      <div className="space-y-5 pt-4 text-center">
        <h1 className="font-heading text-3xl font-semibold text-berry">{bonus.state === "used" ? t.bonusUsed : t.bonusInvalid}</h1>
        {bonus.orderId && (
          <a href={`/processing/${bonus.orderId}${qLang(locale)}`} className="btn btn-green">
            {t.bonusSee}
          </a>
        )}
      </div>
    );
  }

  const showForm = !cartoon || !!bonus;
  const bundleBox = (
    <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 px-1 py-1 text-left text-base text-ink/80">
      <input type="checkbox" checked={bundle} onChange={(e) => setBundle(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#165B33]" />
      <span>{isPt ? fill(t.bundlePitch, { ...vars, secondVideo: pay === "pix" ? vars.secondVideoPix : vars.secondVideo, bundleTotal: ptQuote("video", true, pay).label + (pay === "pix" ? " no Pix" : "") }) : t.bundle}</span>
    </label>
  );

  const emailBlock = (
    <div>
      <label htmlFor="email" className="mb-1 block text-lg font-bold">{t.emailLabel}</label>
      <input
        ref={emailRef}
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        className="field !text-base"
        placeholder="name@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <p className="mt-1 text-base text-ink/75">{t.emailHelp}</p>
    </div>
  );
  const messageBlock = (
    <div>
      <button
        type="button"
        onClick={() => setMsgOpen((o) => !o)}
        aria-expanded={msgOpen}
        aria-controls="message-panel"
        className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-2xl border-2 border-pine/40 bg-white px-4 py-2 text-left text-lg font-bold text-pine"
      >
        <span>{t.addMsg}</span>
        <span aria-hidden className={`text-2xl transition-transform ${msgOpen ? "rotate-45" : ""}`}>+</span>
      </button>
      <div id="message-panel" className={`grid transition-all duration-300 ease-out ${msgOpen ? "mt-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`} aria-hidden={!msgOpen}>
        <div className="overflow-hidden">
          <label htmlFor="message" className="mb-1 block text-xl font-bold">{t.msg}</label>
          <input
            id="message"
            name="message"
            type="text"
            tabIndex={msgOpen ? 0 : -1}
            className="field"
            value={message}
            maxLength={MAX_MESSAGE}
            placeholder={t.msgPh}
            onChange={(e) => setMessage(e.target.value)}
          />
          <p className="mt-1 text-lg">{t.letters.replace("{n}", String(message.length)).replace("{max}", String(MAX_MESSAGE))}</p>
        </div>
      </div>
    </div>
  );
  // ---- /pt-br only: pay choice, WhatsApp, photo-first options ----
  const qPhoto = ptQuote("photo", false, pay);
  const qVideo = ptQuote("video", bundle, pay);
  const qUpg = ptQuote("upgrade", false, pay);
  const priceLine = (q: ReturnType<typeof ptQuote>) =>
    pay === "pix" ? (
      <>
        <b className="text-pine">{q.label} no Pix</b> {q.iof > 0 ? <span className="text-base text-ink/70">(+ {q.iofLabel} IOF = {q.totalLabel} total)</span> : null}
      </>
    ) : (
      <b className="text-pine">{q.label}</b>
    );
  const waBlock = isPt && showWa ? (
    <div>
      <label htmlFor="whatsapp" className="mb-1 block text-xl font-bold">{t.waLabel}</label>
      <input
        id="whatsapp"
        name="whatsapp"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        className="field !text-base"
        value={whatsapp}
        placeholder={t.waPlaceholder}
        onChange={(e) => setWhatsapp(e.target.value)}
      />
      <p className="mt-1 text-lg">{t.waHelp}</p>
    </div>
  ) : null;
  const payBlock = isPt ? (
    <fieldset className="space-y-2" data-testid="pay-choice">
      <legend className="mb-1 text-xl font-bold">{t.payTitle}</legend>
      <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-4 p-3 ${pay === "pix" ? "border-pine bg-white" : "border-pine/25 bg-white/60"}`}>
        <input type="radio" name="pay" checked={pay === "pix"} onChange={() => setPay("pix")} className="mt-1.5 h-5 w-5 shrink-0 accent-[#165B33]" />
        <span className="text-lg leading-snug">
          <b>{t.payPix}</b> {cfgP.prices.pixDiscountPct > 0 ? <span className="ml-1 inline-block rounded-full bg-pine px-2 py-0.5 text-sm font-extrabold uppercase text-white">{pixTag}</span> : null}
          <br />
          <span className="text-base text-ink/75">{cfgP.prices.absorbPixIof ? t.payPixNoteAbsorb : t.payPixNote}</span>
        </span>
      </label>
      <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-4 p-3 ${pay === "card" ? "border-pine bg-white" : "border-pine/25 bg-white/60"}`}>
        <input type="radio" name="pay" checked={pay === "card"} onChange={() => setPay("card")} className="mt-1.5 h-5 w-5 shrink-0 accent-[#165B33]" />
        <span className="text-lg leading-snug">
          <b>{t.payCard}</b>
          <br />
          <span className="text-base text-ink/75">{t.payCardNote}</span>
        </span>
      </label>
    </fieldset>
  ) : null;
  const ptVideoBtnText = fill(bundle ? t.videoBuyBundle : t.videoBuy, { price: qVideo.label });
  const ptBuyBlock = isPt ? (
    <div className="space-y-3" data-testid="pt-buy">
      {emailBlock}
      {waBlock}
      {payBlock}
      {showPhotoEntry ? <div className="rounded-3xl border-4 border-berry bg-paper p-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-heading text-2xl font-semibold text-berry">{t.photoCardTitle}</h2>
          <span className="rounded-full bg-berry px-2.5 py-0.5 text-sm font-extrabold text-white">{t.photoCardTag}</span>
        </div>
        <p className="text-xl">{priceLine(qPhoto)}</p>
        <button
          ref={buyBtnRef}
          type="button"
          data-testid="result-buy"
          onClick={() => void goToCheckout("photo")}
          disabled={busy}
          className="btn btn-red mt-2 !min-h-[58px] !px-3 !text-xl leading-tight disabled:opacity-70"
        >
          {busy ? t.oneMoment : fill(t.photoBuy, { price: qPhoto.label })}
        </button>
        <p className="mt-2 text-base font-bold text-pine">{fill(t.upgradeNote, { upgrade: ptQuote("upgrade", false, "card").label, upgradePix: pay === "pix" ? ` (${qUpg.label} no Pix)` : "" })}</p>
      </div> : null}
      <div className="rounded-3xl border-4 border-pine bg-paper p-3">
        <h2 className="font-heading text-2xl font-semibold text-pine">{t.videoCardTitle}</h2>
        <p className="text-xl">{priceLine(qVideo)}</p>
        {bundleBox}
        <button type="button" onClick={() => void goToCheckout("video")} disabled={busy} className="btn btn-green mt-1 !min-h-[58px] !px-3 !text-xl leading-tight disabled:opacity-70">
          {busy ? t.oneMoment : ptVideoBtnText}
        </button>
      </div>
      <PtTrustLines items={trustItems} />
    </div>
  ) : null;
  const showSticky = !bonus && showForm && !!photo && !cartoon && !fallbackNote && !makingPreview;
  const pulseCls = pulse ? " mcv-pulse" : "";

  return (
    <form onSubmit={submit} className={`${resultShowing ? "space-y-3 pb-[45vh]" : "space-y-5"}${showSticky ? " pb-32" : ""}`} noValidate>
      {!bonus && <FunnelTracker event="create_view" lang={locale} />}
      {!bonus && (
        <ExitReminder
          locale={locale}
          disabled={makingPreview || !!cartoon || !!fallbackNote || busy}
          onPreview={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            if (!photo) libraryRef.current?.click();
          }}
        />
      )}
      {resultShowing ? (
        <h1 className="text-center font-heading text-[28px] font-semibold leading-tight text-pine sm:text-3xl">{t.previewTitle}</h1>
      ) : (
        <h1 className="font-heading text-3xl font-semibold text-berry">{bonus ? t.bonusTitle : t.title}</h1>
      )}
      {bonus && <p className="text-xl font-bold text-pine">{t.bonusIntro}</p>}
      {isPt && !bonus && !resultShowing && <PtTrustLines items={trustItems} />}

      {cartoon && !bonus && (
        <section className="space-y-3">
          <div className="rounded-2xl border-2 border-gold bg-paper p-1.5 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cartoon.previewUrl}
              alt={t.previewAlt}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              onLoad={onPreviewShown}
              onError={() => {
                clearCartoon();
                setFallbackNote(t.noShow);
              }}
              className="mx-auto max-h-[46vh] w-auto select-none rounded-xl object-contain"
              style={{ WebkitTouchCallout: "none" }}
            />
          </div>
          {isPt ? ptBuyBlock : <div className="space-y-1.5">
            {emailBlock}
            <button
              ref={buyBtnRef}
              type="button"
              data-testid="result-buy"
              onClick={() => void goToCheckout("video")}
              disabled={busy}
              className="btn btn-red !min-h-[58px] whitespace-nowrap !px-3 !text-[26px] leading-tight disabled:opacity-70 sm:!text-2xl"
            >
              {busy ? t.oneMoment : bundle ? t.buyBundle : t.buy}
            </button>
            <button type="button" onClick={() => void goToCheckout("photo")} disabled={busy} className="mx-auto block min-h-[40px] py-1 text-lg text-ink/80 underline decoration-dotted underline-offset-4 disabled:opacity-60">
              {t.photoOnly}
            </button>
            <p className="text-center text-base font-bold text-pine">🔒 {t.trust}</p>
          </div>}
          {!isPt && bundleBox}
          <button type="button" onClick={clearCartoon} className="mx-auto block min-h-[48px] px-4 py-2 text-lg font-bold text-pine underline underline-offset-4">
            {t.change}
          </button>
        </section>
      )}

      {showForm && (
        <>
          <section className="space-y-3">
            <h2 className="font-heading text-2xl font-semibold text-pine">{t.s1}</h2>
            {photo && (
              <div className="card text-center">
                {preview && !previewFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt={t.chosenAlt} onError={() => setPreviewFailed(true)} className="mx-auto max-h-48 rounded-xl" />
                ) : (
                  <p className="text-xl font-bold">{t.chosen} {photo.name}</p>
                )}
              </div>
            )}
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onPick} className="hidden" />
            <input ref={libraryRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={onPick} className="hidden" />
            <button type="button" onClick={() => libraryRef.current?.click()} className="btn btn-green">
              {photo ? t.chooseOther : t.choose}
            </button>
            <button type="button" onClick={() => cameraRef.current?.click()} className="btn btn-light">
              {t.take}
            </button>
            <p className="text-lg">{t.types}</p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-2xl font-semibold text-pine">{t.s2}</h2>
            {names.map((n, i) => (
              <div key={i}>
                <label htmlFor={`name-${i}`} className="mb-1 block text-xl font-bold">
                  {t.name} {names.length > 1 ? i + 1 : ""}
                </label>
                <input
                  id={`name-${i}`}
                  ref={i === 0 ? nameRef : undefined}
                  name={`name-${i}`}
                  type="text"
                  className="field"
                  value={n}
                  maxLength={30}
                  autoComplete="off"
                  onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
                />
                {i === 0 && <p className="mt-1 text-lg">{t.nameHelp}</p>}
              </div>
            ))}
            {names.length < MAX_NAMES && (
              <button type="button" onClick={() => setNames([...names, ""])} className="btn btn-light">
                {t.addName}
              </button>
            )}
          </section>

        </>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-berry bg-white p-4 text-xl font-bold text-berry-dark">
          {error}
        </div>
      )}

      {bonus && (
        <>
          {busy && <ChristmasLoader mode="video" names={names} locale={locale} title={t.loadingVideo} />}
          <button type="submit" disabled={busy || bonus.state === "checking"} className="btn btn-red !min-h-[80px] !text-2xl disabled:opacity-70">
            {busy ? t.oneMoment : t.bonusSubmit}
          </button>
          {messageBlock}
        </>
      )}

      {!bonus && showForm && makingPreview && <ChristmasLoader mode="preview" names={names} locale={locale} title={t.loadingPreview} />}

      {!bonus && showForm && fallbackNote && (
        <div className="space-y-2">
          <p role="status" className="px-1 text-center text-lg text-ink/80">
            {fallbackNote}
          </p>
          {emailBlock}
          {waBlock}
          {payBlock}
          {bundleBox}
          <button type="button" onClick={() => void goToCheckout("video")} disabled={busy} className="btn btn-red !min-h-[80px] !text-2xl disabled:opacity-70">
            {busy ? t.oneMoment : isPt ? fill(bundle ? t.fallbackBuyBundle : t.fallbackBuy, { ...vars, video: qVideo.label, bundleTotal: qVideo.label }) : bundle ? t.fallbackBuyBundle : t.fallbackBuy}
          </button>
          {isPt ? <PtTrustLines items={trustItems} /> : <p className="text-center text-base font-bold text-pine">🔒 {t.trust}</p>}
        </div>
      )}

      {!bonus && showForm && !fallbackNote && (
        <>
          <button type="submit" disabled={busy || makingPreview} className={`btn btn-red !min-h-[80px] !text-3xl disabled:opacity-70${pulseCls}`}>
            {makingPreview ? t.painting : t.seePreview}
          </button>
          <p className="text-center text-lg">{t.reassure}</p>
          {messageBlock}
          {isPt ? (
            <div className="text-center text-lg">
              <p className="font-bold text-pine">{t.skipTitle}</p>
              <button type="button" onClick={() => void goToCheckout("video", "pix")} disabled={busy || makingPreview} className="mx-1 min-h-[48px] underline">
                {fill(t.skipPix, { ...vars, price: ptQuote("video", false, "pix").label })}
              </button>
              <button type="button" onClick={() => void goToCheckout("video", "card")} disabled={busy || makingPreview} className="mx-1 min-h-[48px] underline">
                {fill(t.skipCard, { price: ptQuote("video", false, "card").label })}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => void goToCheckout("video")} disabled={busy || makingPreview} className="mx-auto block min-h-[48px] text-lg underline">
              {t.skip}
            </button>
          )}
        </>
      )}
      {resultShowing && (
        <div
          data-testid="sticky-buy"
          aria-hidden={!buyOffscreen}
          className={`fixed inset-x-0 bottom-0 z-40 border-t-2 border-gold bg-paper/95 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.18)] backdrop-blur transition-transform duration-300 ${buyOffscreen ? "translate-y-0" : "pointer-events-none translate-y-full"}`}
        >
          <button
            type="button"
            tabIndex={buyOffscreen ? 0 : -1}
            onClick={() => (isPt ? buyBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }) : void goToCheckout("video"))}
            disabled={busy}
            className="btn btn-red !min-h-[58px] whitespace-nowrap !px-3 !text-[26px] leading-tight disabled:opacity-70 sm:!text-2xl"
          >
            {busy ? t.oneMoment : isPt ? t.stickyChoose : bundle ? t.buyBundle : t.buy}
          </button>
        </div>
      )}
      {showSticky && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-gold bg-paper/95 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.18)] backdrop-blur">
          <button type="button" data-testid="sticky-preview" onClick={() => void makePreview()} disabled={busy} className={`btn btn-red !min-h-[68px] !px-3 !text-xl disabled:opacity-70${pulseCls}`}>
            {t.seePreview}
          </button>
        </div>
      )}
      {!bonus && showForm && !fallbackNote && (
        <p className="text-center text-lg">
          {t.sale} · {t.movie}
        </p>
      )}
    </form>
  );
}
