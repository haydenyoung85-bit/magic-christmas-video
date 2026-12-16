"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { isEmail } from "@/lib/validate";
import FunnelTracker, { getAttrib, sessionId, trackFunnel } from "@/components/FunnelTracker";
import RecipientLock from "@/components/RecipientLock";
import dynamic from "next/dynamic";
// Speed (Meta in-app browser): heavy conditional UI loads only when needed, not in the initial /create bundle.
const PixInline = dynamic(() => import("@/components/PixInline"), { ssr: false });
const ChristmasLoader = dynamic(() => import("@/components/ChristmasLoader"), { ssr: false });
const ExitReminder = dynamic(() => import("@/components/ExitReminder"), { ssr: false });
const ExpressCheckout = dynamic(() => import("@/components/ExpressCheckout"), { ssr: false });
import { pixelTrack, pixelTrackCustom } from "@/lib/pixel";
import { currencyFor, money, qLang, type Locale } from "@/lib/locale";
import { Closers, HeadStartBar, ProofLine, TierGrid, type Tier, type TierId } from "@/components/Funnel";
import type { Pay } from "@/lib/ptbr";
import { CREATE_T } from "@/lib/copy-create";
import { DEFAULT_CONFIG, fill, priceTable, priceVars, publicConfig, quote, type PublicConfig, type SiteConfig } from "@/lib/site-config-shared";
import { normalizeWhatsapp } from "@/lib/whatsapp";
import PtTrustLines from "@/components/PtTrustLines";
import { preparePhoto, PhotoPrepError, type PrepStage } from "@/lib/photo-prep";
import { UPLOAD_T } from "@/lib/copy-upload";
import PreviewStage from "@/components/PreviewStage";
import ProgressOverlay from "@/components/ProgressOverlay";
import { IAB_TIP, isMetaInApp } from "@/lib/inapp";

const MAX_NAMES = 3;
const MAX_MESSAGE = 120;

type SavedPreview = { previewId: string; previewUrl: string; names: string; email: string; clipUrl?: string };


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

export default function CreateForm({ locale, config, variant = "default", startHeader }: { locale: Locale; config?: PublicConfig; variant?: "start" | "default"; startHeader?: ReactNode }) {
  const cfgP = config ?? publicConfig(DEFAULT_CONFIG, locale);
  const isDe = locale === "de";
  const isStart = variant === "start" && (locale === "pt-br" || isDe);
  const isDeStart = isStart && isDe;
  const offer: "start" | "default" = isStart ? "start" : "default";
  // Pricing helpers only need prices; the rest of SiteConfig is not used here.
  const cfgFull = { ...DEFAULT_CONFIG, prices: cfgP.prices, toggles: cfgP.toggles } as SiteConfig;
  const vars = priceVars(cfgFull, locale);
  const t = Object.fromEntries(Object.entries({ ...(CREATE_T[locale] as Record<string, string>), ...cfgP.copy.create }).map(([k, v]) => [k, fill(v, vars)])) as Record<string, string>;
  const showWa = cfgP.toggles.showWhatsAppField;
  const showPhotoEntry = cfgP.toggles.showPhotoEntry;
  const ptQuote = (product: "video" | "photo" | "upgrade", b: boolean, p: Pay) => {
    // Post-payment 2nd video on Pix: exactly half of what the first order paid (the server re-checks it).
    if (second && product === "video" && !b && p === "pix") return { cents: second.cents, iof: 0, total: second.cents, label: money(second.cents, "brl"), iofLabel: money(0, "brl"), totalLabel: money(second.cents, "brl") };
    return quote(cfgFull, product, b, p, product === "video" ? offer : "default");
  };
  const pixTag = fill(t.pixBadge ?? "", vars);
  const trustItems = cfgP.copy.trustLines.map((x) => fill(x, vars));
  const STORE_KEY = locale === "en" ? "mcv:lastPreview" : `mcv:lastPreview:${locale}`;
  const supportWa = (cfgP as { support?: { whatsapp?: string } }).support?.whatsapp ?? "";
  const PRICE = priceTable(cfgFull, locale);
  const U = UPLOAD_T[locale];
  const F = Object.fromEntries(Object.entries({ ...DEFAULT_CONFIG.copy[locale].funnel, ...((cfgP.copy as { funnel?: Record<string, string> }).funnel ?? {}) }).map(([k, v]) => [k, fill(v, vars)])) as Record<string, string>;
  const cur = currencyFor(locale);
  const m = (c: number) => money(c, cur);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [prep, setPrep] = useState<{ label: string; pct: number } | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [demoPhoto, setDemoPhoto] = useState(false);
  const [samplePreview, setSamplePreview] = useState(false);
  const sampleRef = useRef<HTMLElement>(null);
  const pickSeq = useRef(0);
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
  const [product, setProduct] = useState<"video" | "photo">("video");
  const isPt = locale === "pt-br";
  const [pay, setPay] = useState<Pay>("pix");
  // ?second=<paidOrderId>: half-price 2nd video offered on the processing screen after the first payment.
  const [second, setSecond] = useState<{ id: string; cents: number } | null>(null);
  const [whatsapp, setWhatsapp] = useState("");
  // Free preview step
  const [cartoon, setCartoon] = useState<SavedPreview | null>(null);
  const [makingPreview, setMakingPreview] = useState(false);
  // Watermarked moving preview: poster shows immediately, the clip swaps in when ready.
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [clipPending, setClipPending] = useState(false);
  // Set when the free preview could not be made: shows a warm retry card (never a blind-pay button).
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);
  const [inApp, setInApp] = useState(false);
  const [iabTip, setIabTip] = useState(false);
  const previewingRef = useRef(false);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastInitiate = useRef(0);
  // Second video (already paid) mode
  const [bonus, setBonus] = useState<{ id: string; token: string; state: "checking" | "ok" | "used" | "invalid"; orderId?: string } | null>(null);
  const shownRef = useRef<string | null>(null);
  const [msgOpen, setMsgOpen] = useState(false);
  const [personalOpen, setPersonalOpen] = useState(false);
  // Short quiz: who-for (screen 1) then photo (screen 2), every language. Other questions are optional after the preview. Prominent skip-to-upload on screen 1; bonus/second/resume bypass it.
  const quizEligible = true;
  const [quizActive, setQuizActive] = useState(quizEligible);
  const [quizStep, setQuizStep] = useState(0);
  const [quiz, setQuiz] = useState<Record<string, string>>({});
  const [quizMemory, setQuizMemory] = useState("");
  const quizStartedRef = useRef(false);
  const quizDoneRef = useRef(false);
  const [pulse, setPulse] = useState(false);
  const pulsedRef = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  // Sticky buy bar on the preview result: always visible with price (preview->checkout leak fix).
  const buyBtnRef = useRef<HTMLButtonElement>(null);
  // Inline Pix sheet (PT-BR, after a preview) + WhatsApp help fallback sheet.
  const [pixFor, setPixFor] = useState<"video" | "photo" | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [pixDemo, setPixDemo] = useState<{ png: string; svg: string; data: string; expiresAt: number } | null>(null);

  useEffect(() => {
    // /create?admin=<secret> skips payment (the server checks the secret).
    const q = new URLSearchParams(window.location.search);
    setAdmin(q.get("admin") ?? "");
    setInApp(isMetaInApp());
    // Landing tier links: ?plan=photo|video|bundle pre-selects that tier on the preview.
    const plan = q.get("plan");
    if (isStart) {
      // /pt-br/start sells one thing: the full video.
    } else if (plan === "photo") setProduct("photo");
    else if (plan === "bundle") setBundle(true);
    setSample(q.get("sample") === "1");
    const sec = locale === "pt-br" ? q.get("second") : null;
    if (sec) setQuizActive(false);
    if (sec && /^[0-9a-f-]{36}$/i.test(sec)) {
      fetch("/api/orders/" + sec, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && typeof d.secondOfferCents === "number" && d.secondOfferCents > 0) {
            setSecond({ id: sec, cents: d.secondOfferCents });
            setPay("pix");
            setBundle(false);
          }
        })
        .catch(() => {});
    }
    if (q.get("bonus") || q.get("resume") || q.get("skip") === "1") setQuizActive(false);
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
    // Pix recovery email: ?resume=<orderId> brings back the saved preview so they can make a fresh Pix.
    const resume = q.get("resume");
    if (resume && /^[0-9a-f-]{36}$/.test(resume)) {
      fetch("/api/pix/resume?o=" + encodeURIComponent(resume), { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { paid?: boolean; orderId?: string; previewId?: string; previewUrl?: string; names?: string[]; email?: string; whatsapp?: string }) => {
          if (d.paid && d.orderId) return void (window.location.href = "/processing/" + d.orderId + "?lang=pt-br");
          if (!d.previewId || !d.previewUrl) return;
          const saved: SavedPreview = { previewId: d.previewId, previewUrl: d.previewUrl, names: (d.names ?? []).join(" | "), email: d.email ?? "" };
          setCartoon(saved);
          if (d.names?.length) setNames(d.names.slice(0, MAX_NAMES));
          if (d.email) setEmail(d.email);
          if (d.whatsapp) setWhatsapp(d.whatsapp.replace(/^55/, ""));
          try {
            sessionStorage.setItem(STORE_KEY, JSON.stringify(saved));
          } catch {
            // ignore
          }
        })
        .catch(() => {});
    }
    // Screenshot/test hook only: a demo Pix QR from sessionStorage (never set by real visitors).
    try {
      const demo = JSON.parse(sessionStorage.getItem("mcv:pixDemo") || "null");
      if (demo?.data) setPixDemo(demo);
    } catch {
      // ignore
    }
    // Refreshing the page brings back the preview we already made, without making it again.
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null") as SavedPreview | null;
      if (saved?.previewId && saved.previewUrl) {
        setQuizActive(false);
        setCartoon(saved);
        if (saved.names) setNames(saved.names.split(" | ").slice(0, MAX_NAMES));
        if (saved.email) setEmail(saved.email);
      }
    } catch {
      // ignore
    }
  }, [STORE_KEY, isStart]);

  useEffect(() => {
    if (!quizActive || quizStartedRef.current) return;
    quizStartedRef.current = true;
    trackFunnel("quiz_start", locale);
  }, [quizActive, locale]);

  // Meta in-app browsers: a cancelled / silent file picker gets the "open in browser" tip.
  useEffect(() => {
    if (!inApp) return;
    const els = [libraryRef.current, cameraRef.current];
    const onCancel = () => setIabTip(true);
    els.forEach((el) => el?.addEventListener("cancel", onCancel));
    return () => els.forEach((el) => el?.removeEventListener("cancel", onCancel));
  }, [inApp]);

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

  // Moving preview: ask the server to start/poll the watermarked clip for this preview.
  // One clip per preview server-side (locks + daily cap); the poster stays up until it is ready,
  // and any failure/disabled state simply leaves the poster as the preview.
  const cartoonId = cartoon?.previewId;
  const cartoonClip = cartoon?.clipUrl;
  useEffect(() => {
    if (!cartoonId || bonus || (admin && sample)) {
      setClipPending(false);
      return;
    }
    if (cartoonClip) {
      setClipUrl(cartoonClip);
      setClipPending(false);
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setClipUrl(null);
    setClipPending(true);
    const poll = async (attempt: number) => {
      try {
        const res = await fetch("/api/preview/clip", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ previewId: cartoonId }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (data.status === "ready" && data.clipUrl) {
          setClipUrl(data.clipUrl);
          setClipPending(false);
          try {
            const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null") as SavedPreview | null;
            if (saved?.previewId === cartoonId) sessionStorage.setItem(STORE_KEY, JSON.stringify({ ...saved, clipUrl: data.clipUrl }));
          } catch {
            // ignore
          }
          return;
        }
        if (data.status === "failed" || data.status === "disabled" || res.status === 404) {
          setClipPending(false);
          return;
        }
      } catch {
        // network hiccup: keep polling briefly, poster is already showing
      }
      if (cancelled) return;
      if (attempt >= 39) {
        setClipPending(false);
        return;
      }
      timer = setTimeout(() => void poll(attempt + 1), 3000);
    };
    void poll(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cartoonId, cartoonClip, bonus, admin, sample, STORE_KEY]);

  function focusField(el: HTMLInputElement | null) {
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }

  function revealError(msg: string, anchorId?: string) {
    setError(msg);
    setTimeout(() => {
      const el = (anchorId && document.getElementById(anchorId)) || nameRef.current || errorRef.current;
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el instanceof HTMLInputElement) {
        try { el.focus({ preventScroll: true }); } catch { el.focus(); }
      }
    }, 60);
  }

  function clearCartoon() {
    setCartoon(null);
    setClipUrl(null);
    setClipPending(false);
    setFallbackNote(null);
    try {
      sessionStorage.removeItem(STORE_KEY);
    } catch {
      // ignore
    }
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    clearTimeout(tipTimer.current);
    setIabTip(false);
    const seq = ++pickSeq.current;
    if (!bonus) trackFunnel("upload_start", locale, undefined, undefined, inApp);
    setError(null);
    setUploadErr(null);
    setDemoPhoto(false);
    setSamplePreview(false);
    setPhoto(null);
    clearCartoon();
    const labels: Record<PrepStage, string> = { reading: U.reading, heic: U.heic, compressing: U.compressing, done: U.ready };
    setPrep({ label: U.reading, pct: 5 });
    try {
      const ready = await preparePhoto(f, (s, pct) => {
        if (seq === pickSeq.current) setPrep({ label: labels[s], pct });
      });
      if (seq !== pickSeq.current) return;
      setPhoto(ready);
      if (!bonus) {
        trackFunnel("upload_success", locale, undefined, undefined, inApp);
        trackFunnel("photo_uploaded", locale, undefined, undefined, inApp);
        pixelTrack("Lead", { content_name: "photo_upload", language: locale });
      }
      setTimeout(() => {
        if (seq === pickSeq.current) setPrep(null);
      }, 450);
      // Zero extra taps: the free preview starts as soon as the photo is ready, in every language.
      if (!bonus) void makePreview(ready);
    } catch (err) {
      if (seq !== pickSeq.current) return;
      const reason = err instanceof PhotoPrepError ? err.reason : "other";
      setPrep(null);
      setUploadErr(U.err[reason]);
      if (!bonus) trackFunnel("upload_fail", locale, undefined, reason, inApp);
      if (inApp) setIabTip(true);
    }
  }

  /** In the Facebook/Instagram browser a tap on the picker can do nothing at all: after a few seconds, offer the way out. */
  function armIabTip() {
    if (!inApp) return;
    clearTimeout(tipTimer.current);
    const seq = pickSeq.current;
    tipTimer.current = setTimeout(() => {
      if (pickSeq.current === seq) setIabTip(true);
    }, 7000);
  }

  function pickSample() {
    pickSeq.current++;
    setPrep(null);
    setUploadErr(null);
    setError(null);
    setPhoto(null);
    clearCartoon();
    setDemoPhoto(true);
    setSamplePreview(false);
    if (!bonus) trackFunnel("sample_used", locale, undefined, undefined, inApp);
  }

  function checkDetails(needPhoto: boolean, needEmail = false, hasPhoto = !!photo): string[] | null {
    const typed = names.map((n) => n.trim()).filter(Boolean);
    if (!typed.length) {
      revealError(t.errName, "recipient-name");
      return null;
    }
    if (needPhoto && !hasPhoto && !cartoon && !demoPhoto) {
      revealError(demoPhoto ? U.sampleNeedOwn : t.errPhoto);
      return null;
    }
    if ((needEmail || email.trim()) && !isEmail(email.trim())) {
      revealError(t.errEmail, "email");
      return null;
    }
    setError(null);
    return typed;
  }

  async function makePreview(fileOverride?: File) {
    const file = fileOverride ?? photo;
    if (busy || makingPreview || previewingRef.current || (prep && !fileOverride)) return;
    const started = Date.now();
    if (!names.some((n) => n.trim())) {
      revealError(t.errName, "recipient-name");
      return;
    }
    // Built-in sample photo: show the pre-made watermarked sample preview (no upload, no Replicate cost).
    if (demoPhoto && !file) {
      setError(null);
      setMakingPreview(true);
      setTimeout(() => {
        setMakingPreview(false);
        setSamplePreview(true);
        setTimeout(() => sampleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      }, 900);
      return;
    }
    const cleanNames = checkDetails(true, false, !!file);
    if (!cleanNames || !file) return;
    previewingRef.current = true;
    setPulse(false);
    setMakingPreview(true);
    setFallbackNote(null);
    try {
      const small = await shrinkPhoto(file);
      const fd = new FormData();
      fd.append("photo", small, "photo.jpg");
      cleanNames.forEach((n) => fd.append("names", n));
      if (email.trim()) fd.append("email", email.trim());
      fd.append("locale", locale);
      fd.append("variant", variant);
      const sid = sessionId();
      if (sid) fd.append("sid", sid);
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
      } else if (data.retry || res.status >= 500 || res.status === 429) {
        setQuizActive(false);
        setFallbackNote(data.error || U.retryNote);
      } else {
        setError(data.error || t.errGeneric);
      }
    } catch {
      trackFunnel("preview_failed", locale, undefined, undefined, inApp, Date.now() - started);
      setQuizActive(false);
      setFallbackNote(U.errNet);
    } finally {
      previewingRef.current = false;
      setMakingPreview(false);
    }
  }

  /** Standard InitiateCheckout the moment the buyer taps a pay button (deduped: the bump sheet and the checkout call both pass through here). */
  function fireInitiate(prod: "video" | "photo", pm?: Pay) {
    if (Date.now() - lastInitiate.current < 60000) return;
    lastInitiate.current = Date.now();
    const value = isPt ? ptQuote(prod, bundle, pm ?? pay).cents / 100 : prod === "photo" ? PRICE.photo / 100 : (PRICE.video + (bundle ? PRICE.bundleAddOn : 0)) / 100;
    pixelTrack("InitiateCheckout", { value, currency: currencyFor(locale).toUpperCase(), content_name: prod === "photo" ? "Photo" : bundle ? "Video bundle" : "Video", language: locale });
  }

  async function goToCheckout(product: "video" | "photo" = "video", payOverride?: Pay) {
    if (busy || makingPreview) return;
    trackFunnel("buy_tap", locale);
    const cleanNames = checkDetails(false);
    if (!cleanNames) return;
    if (isPt && whatsapp.trim() && !normalizeWhatsapp(whatsapp)) {
      revealError(t.waInvalid, "whatsapp");
      return;
    }
    if (!photo && !cartoon) {
      revealError(demoPhoto ? U.sampleNeedOwn : t.errPhoto);
      return;
    }
    fireInitiate(product, payOverride);
    // PT-BR Pix with a saved preview: inline QR + Copia e Cola, no redirect.
    if (isPt && cartoon && (payOverride ?? pay) === "pix") {
      setPixFor(product);
      return;
    }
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
      fd.append("offer", offer);
      fd.append("variant", variant);
      fd.append("attrib", getAttrib());
      const sid = sessionId();
      if (sid) fd.append("sid", sid);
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
      pixelTrack("AddPaymentInfo", { value, currency: currencyFor(locale).toUpperCase(), content_name: product === "photo" ? "Photo" : bundle ? "Video bundle" : "Video", language: locale });
      // Give the pixel a moment to send before leaving the page.
      setTimeout(() => {
        window.location.href = data.url;
      }, 250);
    } catch {
      setError(t.errNet);
      setBusy(false);
    }
  }

  /** Buy tap goes STRAIGHT to checkout (Stripe/Pix). No upsell sheet in between:
      10 previews -> 0 checkouts with the bump intercept; the bundle is already a tier option. */
  function buy(payOverride?: Pay) {
    if (busy || makingPreview) return;
    fireInitiate(product, payOverride);
    void goToCheckout(product, payOverride);
  }
  function selectTier(id: TierId) {
    setProduct(id === "photo" ? "photo" : "video");
    setBundle(id === "bundle");
  }

  /** On-site Apple Pay / Google Pay / Link above the hosted-checkout button (fallback always stays). */
  async function createExpressIntent(walletEmail: string) {
    if (!cartoon) throw new Error("no preview");
    const cleanNames = checkDetails(false);
    if (!cleanNames) throw new Error("name");
    fireInitiate(product, isPt ? "card" : undefined);
    const fd = new FormData();
    fd.append("previewId", cartoon.previewId);
    cleanNames.forEach((n) => fd.append("names", n));
    fd.append("message", message.trim());
    fd.append("email", email.trim());
    fd.append("walletEmail", walletEmail);
    fd.append("locale", locale);
    fd.append("product", product);
    if (product === "video" && bundle) fd.append("bundle", "1");
    if (isPt && whatsapp.trim()) fd.append("whatsapp", whatsapp.trim());
    fd.append("offer", offer);
    fd.append("variant", variant);
    fd.append("attrib", getAttrib());
    const sid = sessionId();
    if (sid) fd.append("sid", sid);
    const res = await fetch("/api/express/intent", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.clientSecret) throw new Error(data.error || "express failed");
    pixelTrack("AddPaymentInfo", { value: data.value, currency: currencyFor(locale).toUpperCase(), content_name: product === "photo" ? "Photo" : bundle ? "Video bundle" : "Video", language: locale });
    return { clientSecret: data.clientSecret as string, orderId: data.orderId as string };
  }
  const expressFor = (amountCents: number) => (
    <ExpressCheckout
      locale={locale}
      amountCents={amountCents}
      currency={currencyFor(locale)}
      validate={() => !!checkDetails(false)}
      createIntent={createExpressIntent}
      onError={setError}
    />
  );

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
    else if (cartoon) void goToCheckout();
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
  const emailBlock = (
    <div className="rounded-2xl border-2 border-pine/20 bg-white/60 p-3" data-testid="email-optional">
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
  const tier: TierId = product === "photo" ? "photo" : bundle ? "bundle" : "video";
  const SPEC: Record<Locale, string> = {
    en: "40-second Christmas film with music and your dedication. MP4 by email in about 5 minutes.",
    es: "Película de Navidad de 40 segundos con música y tu dedicatoria. MP4 por correo en unos 5 minutos.",
    "pt-br": "Filme de Natal de 40 segundos com música e sua dedicatória. MP4 por e-mail em cerca de 5 minutos.",
    de: "40-Sekunden-Weihnachtsfilm mit Musik und Ihrer Widmung. MP4 per E-Mail in etwa 5 Minuten.",
  };
  const FOR_LINE: Record<Locale, string> = { en: "For {name}", es: "Para {name}", "pt-br": "Para {name}", de: "Für {name}" };
  const SEND: Record<Locale, string> = {
    en: "Send to {name} — {price}",
    es: "Enviar a {name} — {price}",
    "pt-br": "Enviar para {name} — {price}",
    de: "An {name} senden — {price}",
  };
  const WHO_ERR: Record<Locale, string> = {
    en: "Please choose who this film is for.",
    es: "Elige para quién es esta película.",
    "pt-br": "Escolha para quem é este filme.",
    de: "Bitte wählen Sie, für wen dieser Film ist.",
  };
  const REACTION: Record<Locale, string> = {
    en: "Picture their face when they see themselves in it. That reaction is the gift.",
    es: "Imagina su cara al verse en la película. Esa reacción es el regalo.",
    "pt-br": "Imagine a reação deles ao se verem no filme. Essa reação é o presente.",
    de: "Stellen Sie sich ihr Gesicht vor, wenn sie sich im Film sehen. Diese Reaktion ist das Geschenk.",
  };
  const closersEl = <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} />;
  const tierPicker = (tiers: Tier[]) => (<div className="space-y-1"><p className="text-center font-heading text-[20px] font-semibold leading-tight text-pine" data-testid="tiers-title">{F.tiersTitle}</p><TierGrid layout="stack" tiers={tiers.filter((x) => x.id !== "photo" || showPhotoEntry)} badge={F.mostChosen} selected={tier} onSelect={selectTier} /></div>);
  // EN / ES (USD)
  const enTiers: Tier[] = [
    { id: "photo", title: F.tierPhoto, price: m(PRICE.photo), desc: F.tierPhotoDesc },
    { id: "video", title: F.tierVideo, price: m(PRICE.video), desc: F.tierVideoDesc },
    { id: "bundle", title: F.tierBundle, price: m(PRICE.video + PRICE.bundleAddOn), desc: F.tierBundleDesc },
  ];
  const recipientName = names.map((n) => n.trim()).filter(Boolean).join(" & ");
  const forLine = recipientName ? FOR_LINE[locale].replace("{name}", recipientName) : "";
  const sendPrice = isPt
    ? (product === "photo" ? ptQuote("photo", false, isStart ? "pix" : pay) : ptQuote("video", bundle, isStart ? "pix" : pay)).label
    : m(product === "photo" ? PRICE.photo : PRICE.video + (bundle ? PRICE.bundleAddOn : 0));
  const sendLabel = recipientName ? SEND[locale].replace("{name}", recipientName).replace("{price}", sendPrice) : "";
  const enBuyText = sendLabel || (product === "photo" ? fill(F.buyPhoto, { price: m(PRICE.photo) }) : bundle ? t.buyBundle : t.buy);
  // PT-BR (BRL): prices follow the chosen payment (Pix / card); /pt-br/start is Pix-first with its ad price.
  const ptTiers = (pm: Pay): Tier[] => {
    const ph = ptQuote("photo", false, pm), v1 = ptQuote("video", false, pm), v2 = ptQuote("video", true, pm);
    const sub = pm === "pix" ? (ph.cents === ptQuote("photo", false, "card").cents ? "Pix ou cartão" : "no Pix") : undefined;
    return [
      { id: "photo", title: F.tierPhoto, price: ph.label, sub, desc: F.tierPhotoDesc },
      { id: "video", title: F.tierVideo, price: v1.label, sub, desc: F.tierVideoDesc },
      // No strike-through anchor: bundle sold on "2nd video half price" copy alone.
      { id: "bundle", title: F.tierBundle, price: v2.label, sub, desc: F.tierBundleDesc },
    ];
  };
  const qCard = ptQuote("video", bundle, "card");
  const qPixVideo = ptQuote("video", bundle, "pix");
  const qPixPhoto = ptQuote("photo", false, "pix");
  const stickyPixText = sendLabel || (product === "photo" ? "Quero a foto no Pix — " + qPixPhoto.label : "Liberar Vídeo Completo em HD no Pix — " + qPixVideo.label);
  const ptMainText = sendLabel || (product === "photo" ? (pay === "pix" ? stickyPixText : fill(t.photoBuy, { price: qPhoto.label })) : pay === "pix" ? stickyPixText : fill(bundle ? t.videoBuyBundle : t.videoBuy, { price: qVideo.label }));
  const ptMain = (pm?: Pay) => (product === "photo" ? void goToCheckout("photo", pm) : buy(pm));
  const ptBuyBlock = isPt ? (
    <div className="space-y-3" data-testid="pt-buy">
      <ProofLine text={F.proofLine} />
      {tierPicker(ptTiers(pay))}
      {product === "photo" ? <p className="text-center text-sm font-bold text-pine">{fill(t.upgradeNote, { upgrade: ptQuote("upgrade", false, "card").label, upgradePix: pay === "pix" ? " (" + qUpg.label + " no Pix)" : "" })}</p> : null}
      {payBlock}
      {pay === "pix" && (product === "photo" ? qPhoto : qVideo).iof > 0 ? <p className="text-center text-sm text-ink/60">{priceLine(product === "photo" ? qPhoto : qVideo)}</p> : null}
      {pay === "card" ? expressFor(ptQuote(product, bundle, "card").cents) : null}
      <button ref={buyBtnRef} type="button" data-testid="result-buy" onClick={() => ptMain()} disabled={busy} className="btn btn-green !min-h-[58px] !px-3 !text-xl leading-tight disabled:opacity-70">
        {busy ? t.oneMoment : ptMainText}
      </button>
      <ProofLine text={F.proofLine} className="!text-[15px]" />
      <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} className="!text-[15px]" />
      <PtTrustLines items={trustItems} />
      {emailBlock}
      {waBlock}
    </div>
  ) : null;
  const startBuyBlock = isStart ? (
    <div className="space-y-3" data-testid="start-buy">
      <button ref={buyBtnRef} type="button" data-testid="result-buy" onClick={() => ptMain("pix")} disabled={busy} className="btn btn-green !min-h-[64px] !px-3 !text-[21px] leading-tight disabled:opacity-70">
        {busy ? t.oneMoment : (sendLabel || stickyPixText)}
      </button>
      <div className="space-y-1" data-testid="start-trust">
        <ProofLine text={F.proofLine} className="!text-[15px]" />
        <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} className="!text-[15px]" />
        {qPixVideo.iof > 0 ? (
          <p className="text-center text-[15px] text-ink/80">Seu banco soma {qPixVideo.iofLabel} de IOF no Pix.</p>
        ) : (
          <p className="text-center text-[15px] text-ink/80">Você paga exatamente {qPixVideo.label} no Pix — sem IOF nem taxa extra.</p>
        )}
      </div>
      {expressFor(qCard.cents)}
      <button type="button" data-testid="start-card" onClick={() => ptMain("card")} disabled={busy} className="btn !min-h-[56px] !border-pine !bg-white !px-3 !text-[17px] !text-pine leading-tight disabled:opacity-60">
        <span>💳 Pagar com Cartão / Apple Pay / Google Pay<span className="block text-[14px] font-semibold">{qCard.label} no cartão</span></span>
      </button>
      <div className="space-y-2 rounded-3xl border-2 border-gold bg-white/60 p-3">
        <p className="text-base font-bold text-pine">Opcional: onde quer receber?</p>
        {emailBlock}
        {waBlock}
      </div>
      <PtTrustLines items={trustItems} />
    </div>
  ) : null;
  // /de/start: one honest offer. Video price only (no crossed-out anchor), card / Apple Pay / Google Pay via Stripe, no Pix, no WhatsApp.
  const deStartBuyBlock = isDeStart ? (
    <div className="space-y-3" data-testid="start-buy">
      <div className="text-center" data-testid="de-price">
        <span className="text-[28px] font-extrabold text-pine" data-testid="de-video-price">{m(PRICE.video)}</span>
      </div>
      {expressFor(PRICE.video)}
      <button ref={buyBtnRef} type="button" data-testid="result-buy" onClick={() => buy()} disabled={busy} className="btn btn-green !min-h-[64px] !px-3 !text-[21px] leading-tight disabled:opacity-70">
        {busy ? t.oneMoment : (sendLabel || F.startBuy)}
      </button>
      <div className="space-y-1" data-testid="start-trust">
        <ProofLine text={F.proofLine} className="!text-[15px]" />
        <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} className="!text-[15px]" />
        <p className="text-center text-[15px] font-bold text-pine">💳 {F.startPayLine}</p>
        <p className="text-center text-[14px] text-ink/75">{F.startPayNote}</p>
      </div>
      <div className="space-y-2 rounded-3xl border-2 border-gold bg-white/60 p-3">
        {emailBlock}
      </div>
      <PtTrustLines items={trustItems} />
    </div>
  ) : null;
  const waHelpText = "Oi! Estou fazendo meu Vídeo Mágico de Natal e preciso de uma ajudinha com o pagamento. 🎄";
  const helpBtnCls = "flex w-[66px] shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-[#1F8F4A] bg-white px-1 text-[11px] font-extrabold leading-tight text-[#1F8F4A]";
  const helpInner = (
    <>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4 5.1 5.1 0 0 0 3.2.7 2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z" /></svg>
      <span>Ajuda no WhatsApp</span>
    </>
  );
  const showSticky = !bonus && showForm && (!!photo || (demoPhoto && !samplePreview)) && !cartoon && !fallbackNote && !makingPreview && !isStart && !quizActive;
  // ---- Photo picker (shared by /create, /es/create, /pt-br/create and /pt-br/start) ----
  const photoReady = !!photo || demoPhoto;
  const thumbSrc = photo ? (preview && !previewFailed ? preview : null) : demoPhoto ? "/samples/sample-family.jpg" : null;
  const pickId = "mcv-photo-" + variant;
  const camId = "mcv-camera-" + variant;
  const pickerBlock = (
    <div className="space-y-2" data-testid="photo-picker">
      {/* No capture attribute here: that would hide the gallery on Android / Meta in-app browsers. In the Facebook/Instagram browser `accept` is dropped too (its picker silently fails with it). */}
      {photoReady && !prep ? <input ref={libraryRef} id={pickId} data-testid="photo-input" type="file" accept={inApp ? undefined : "image/*,.heic,.heif"} onChange={onPick} className="sr-only" tabIndex={-1} /> : null}
      <input ref={cameraRef} id={camId} type="file" accept="image/*" capture="environment" onChange={onPick} className="sr-only" tabIndex={-1} />
      {photoReady && !prep ? (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-pine bg-white p-2" data-testid="photo-ready">
          {thumbSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbSrc} alt={t.chosenAlt} onError={() => setPreviewFailed(true)} className="h-14 w-14 shrink-0 rounded-xl object-cover" />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-pine text-2xl text-white" aria-hidden>✓</span>
          )}
          <span className="min-w-0 flex-1 leading-tight">
            <b className="block text-[17px] text-pine">{photo ? U.ready : U.sampleChosen}</b>
            <span className="block text-[13px] text-ink/70">{photo ? (photo.size / 1024 < 1024 ? Math.round(photo.size / 1024) + " KB" : (photo.size / 1048576).toFixed(1) + " MB") + " · JPG" : U.sampleSub}</span>
          </span>
          <label htmlFor={pickId} className="flex min-h-[48px] shrink-0 cursor-pointer items-center rounded-xl border-2 border-pine/50 px-3 text-[15px] font-bold text-pine">{U.change}</label>
        </div>
      ) : (
        <div
          data-testid="pick-photo"
          aria-disabled={!!prep}
          className={"relative flex min-h-[72px] w-full cursor-pointer items-center justify-center gap-3 rounded-2xl border-4 border-berry-dark bg-berry px-3 py-2 text-white shadow-md active:scale-[0.99]" + (prep ? " pointer-events-none opacity-80" : "")}
        >
          <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13.5" r="3.8" /></svg>
          <span className="text-left leading-tight">
            <b className="block text-[21px] leading-tight">{U.pick}</b>
            <span className="block text-[13px] font-semibold text-white/90">{U.pickSub}</span>
          </span>
          {/* The real file input sits invisibly ON TOP of the big button: the finger taps the input itself (no label forwarding), the most reliable pattern in Facebook / Instagram / Android WebViews. */}
          <input ref={libraryRef} id={pickId} data-testid="photo-input" type="file" accept={inApp ? undefined : "image/*,.heic,.heif"} onChange={onPick} onClick={() => { trackFunnel("pick_tap", locale, undefined, undefined, inApp); armIabTip(); }} disabled={!!prep} aria-label={U.pick} className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" />
        </div>
      )}
      {prep && (
        <div role="status" aria-live="polite" data-testid="photo-progress" className="space-y-1">
          <div className="flex justify-between text-[15px] font-bold text-pine"><span>{prep.label}</span><span>{prep.pct}%</span></div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-pine/15">
            <div className="h-full rounded-full bg-pine transition-all duration-300" style={{ width: prep.pct + "%" }} />
          </div>
        </div>
      )}
      {uploadErr && (
        <div role="alert" data-testid="photo-error" className="space-y-2 rounded-2xl border-2 border-berry bg-white p-3">
          <p className="text-[16px] font-bold leading-snug text-berry-dark">{uploadErr}</p>
          <label htmlFor={pickId} className="flex min-h-[50px] cursor-pointer items-center justify-center rounded-xl bg-pine px-3 text-[17px] font-bold text-white">{U.retry}</label>
        </div>
      )}
      {!photo && !prep && (
        <div className="flex gap-2">
          <label htmlFor={camId} className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center rounded-xl border-2 border-pine/50 bg-white px-2 text-center text-[14px] font-bold leading-tight text-pine">{U.camera}</label>
          <button type="button" data-testid="sample-photo" onClick={pickSample} className="flex min-h-[48px] flex-[1.3] items-center justify-center rounded-xl border-2 border-gold bg-paper px-2 text-center text-[14px] font-bold leading-tight text-pine">✨ {U.sample}</button>
        </div>
      )}
      <p className="text-center text-[14px] font-bold text-pine" data-testid="photo-trust">{U.trust}</p>
      {inApp && iabTip && !photo && !prep && (
        <p role="status" data-testid="iab-tip" className="rounded-xl bg-gold/30 px-3 py-2 text-center text-[14px] font-bold leading-snug text-pine">{IAB_TIP[locale]}</p>
      )}
    </div>
  );
  // ---- Short quiz, localized (original copy; commitment without 20 questions) ----
  const showQuiz = quizActive && showForm && !bonus && !cartoon && !fallbackNote && !samplePreview;
  type QuizOpt = { v: string; label: string };
  const opt = (pairs: [string, string][]): QuizOpt[] => pairs.map(([v, label]) => ({ v, label }));
  const QUIZ_T: Record<Locale, {
    step: (n: number) => string; last: string; free: string; skip: string; back: string;
    memoryPh: string; memoryLabel: string; cont: string; skipOne: string; effort: string;
    photoTitle: string; photoSub: string; progress: string; personalTitle: string; personalSub: string; greet: (who: string) => string;
    steps: { key: string; q: string; options: QuizOpt[] }[];
  }> = {
    en: {
      step: (n) => "Step " + n + " of 2", last: "Step 2 of 2 — your photo", free: "Free preview · no card needed",
      skip: "Skip — just upload a photo", back: "← Back",
      memoryPh: "Optional — e.g. baking cookies at her house", memoryLabel: "A favorite memory together (optional)",
      cont: "Continue", skipOne: "Skip this one", effort: "Takes under a minute — just 2 quick steps",
      photoTitle: "Add their photo", photoSub: "We will make your free poster right away. Pay only if you love it.",
      progress: "Making their Christmas film", personalTitle: "Make it more personal (optional)", personalSub: "These only change the words at the end of the film. Skip them if you like.",
      greet: (who) => "Merry Christmas" + (who ? ", " + who : "") + "!",
      steps: [
        { key: "who", q: "Who is this film for?", options: opt([["mom", "Mom"], ["dad", "Dad"], ["grandma", "Grandma"], ["partner", "Partner"], ["kids", "Kids"], ["family", "Whole family"], ["pet", "Pet"]]) },
        { key: "occasion", q: "When will they watch it?", options: opt([["morning", "Christmas morning"], ["eve", "Christmas Eve"], ["anytime", "Just because"]]) },
        { key: "relationship", q: "They are your…", options: opt([["parent", "Parent"], ["partner", "Partner"], ["grandparent", "Grandparent"], ["family", "Family"], ["friend", "Best friend"]]) },
        { key: "memory", q: "A favorite memory together?", options: [] },
        { key: "feeling", q: "How should they feel at the end?", options: opt([["tears", "Happy tears"], ["loved", "Loved"], ["laughing", "Laughing"], ["remembered", "Remembered"]]) },
      ],
    },
    es: {
      step: (n) => "Paso " + n + " de 2", last: "Paso 2 de 2 — tu foto", free: "Vista previa gratis · sin tarjeta",
      skip: "Saltar — solo subir una foto", back: "← Atrás",
      memoryPh: "Opcional — ej. hacer galletas en su casa", memoryLabel: "Un recuerdo favorito juntos (opcional)",
      cont: "Continuar", skipOne: "Saltar esta", effort: "Menos de un minuto — solo 2 pasos rápidos",
      photoTitle: "Agrega su foto", photoSub: "Haremos tu póster gratis enseguida. Paga solo si te encanta.",
      progress: "Haciendo su película de Navidad", personalTitle: "Hazla más personal (opcional)", personalSub: "Solo cambian las palabras al final de la película. Sáltalas si quieres.",
      greet: (who) => "¡Feliz Navidad" + (who ? ", " + who.toLowerCase() : "") + "!",
      steps: [
        { key: "who", q: "¿Para quién es esta película?", options: opt([["mom", "Mamá"], ["dad", "Papá"], ["grandma", "Abuela"], ["partner", "Mi pareja"], ["kids", "Los niños"], ["family", "Toda la familia"], ["pet", "Mi mascota"]]) },
        { key: "occasion", q: "¿Cuándo la van a ver?", options: opt([["morning", "Mañana de Navidad"], ["eve", "Nochebuena"], ["anytime", "Sin motivo"]]) },
        { key: "relationship", q: "Es tu…", options: opt([["parent", "Padre o madre"], ["partner", "Pareja"], ["grandparent", "Abuelo o abuela"], ["family", "Familia"], ["friend", "Mejor amigo"]]) },
        { key: "memory", q: "¿Un recuerdo favorito juntos?", options: [] },
        { key: "feeling", q: "¿Cómo quieres que se sienta al final?", options: opt([["tears", "Lágrimas de alegría"], ["loved", "Querido"], ["laughing", "Riendo"], ["remembered", "Recordado"]]) },
      ],
    },
    "pt-br": {
      step: (n) => "Passo " + n + " de 2", last: "Passo 2 de 2 — sua foto", free: "Prévia grátis · sem cartão",
      skip: "Pular — só enviar uma foto", back: "← Voltar",
      memoryPh: "Opcional — ex. fazer biscoitos na casa dela", memoryLabel: "Uma lembrança favorita juntos (opcional)",
      cont: "Continuar", skipOne: "Pular esta", effort: "Menos de um minuto — só 2 passos rápidos",
      photoTitle: "Envie a foto deles", photoSub: "Fazemos seu pôster grátis na hora. Pague só se amar.",
      progress: "Fazendo o filme de Natal deles", personalTitle: "Deixe mais pessoal (opcional)", personalSub: "Isso só muda as palavras no final do filme. Pule se quiser.",
      greet: (who) => "Feliz Natal" + (who ? ", " + who.toLowerCase() : "") + "!",
      steps: [
        { key: "who", q: "Para quem é este filme?", options: opt([["mom", "Mãe"], ["dad", "Pai"], ["grandma", "Avó"], ["partner", "Meu amor"], ["kids", "As crianças"], ["family", "A família toda"], ["pet", "Meu pet"]]) },
        { key: "occasion", q: "Quando eles vão assistir?", options: opt([["morning", "Manhã de Natal"], ["eve", "Véspera de Natal"], ["anytime", "Sem motivo"]]) },
        { key: "relationship", q: "É seu/sua…", options: opt([["parent", "Pai ou mãe"], ["partner", "Amor"], ["grandparent", "Avô ou avó"], ["family", "Família"], ["friend", "Melhor amigo"]]) },
        { key: "memory", q: "Uma lembrança favorita juntos?", options: [] },
        { key: "feeling", q: "Como eles devem se sentir no final?", options: opt([["tears", "Lágrimas de alegria"], ["loved", "Amados"], ["laughing", "Rindo"], ["remembered", "Lembrados"]]) },
      ],
    },
    de: {
      step: (n) => "Schritt " + n + " von 2", last: "Schritt 2 von 2 — Ihr Foto", free: "Kostenlose Vorschau · keine Karte nötig",
      skip: "Überspringen — nur ein Foto hochladen", back: "← Zurück",
      memoryPh: "Optional – z. B. Plätzchen backen bei ihr zu Hause", memoryLabel: "Eine Lieblingserinnerung zusammen (optional)",
      cont: "Weiter", skipOne: "Diese überspringen", effort: "Unter einer Minute – nur 2 kurze Schritte",
      photoTitle: "Fügen Sie ihr Foto hinzu", photoSub: "Wir erstellen Ihr kostenloses Poster sofort. Zahlen Sie nur, wenn es Ihnen gefällt.",
      progress: "Ihr Weihnachtsfilm entsteht", personalTitle: "Persönlicher machen (optional)", personalSub: "Das ändert nur die Worte am Ende des Films. Überspringen ist völlig okay.",
      greet: (who) => "Frohe Weihnachten" + (who ? ", " + who : "") + "!",
      steps: [
        { key: "who", q: "Für wen ist dieser Film?", options: opt([["mom", "Mama"], ["dad", "Papa"], ["grandma", "Oma"], ["partner", "Mein Schatz"], ["kids", "Die Kinder"], ["family", "Die ganze Familie"], ["pet", "Mein Haustier"]]) },
        { key: "occasion", q: "Wann werden sie ihn sehen?", options: opt([["morning", "Weihnachtsmorgen"], ["eve", "Heiligabend"], ["anytime", "Einfach so"]]) },
        { key: "relationship", q: "Es ist Ihr/Ihre…", options: opt([["parent", "Mutter oder Vater"], ["partner", "Partner"], ["grandparent", "Oma oder Opa"], ["family", "Familie"], ["friend", "Bester Freund"]]) },
        { key: "memory", q: "Eine Lieblingserinnerung zusammen?", options: [] },
        { key: "feeling", q: "Wie sollen sie sich am Ende fühlen?", options: opt([["tears", "Freudentränen"], ["loved", "Geliebt"], ["laughing", "Lachend"], ["remembered", "In Erinnerung"]]) },
      ],
    },
  };
  const QT = QUIZ_T[locale];
  const QUIZ = QT.steps;
  function quizAdvance(key: string, value: string) {
    const next = { ...quiz, [key]: value };
    setQuiz(next);
    try { sessionStorage.setItem(locale === "en" ? "mcv:quiz" : "mcv:quiz:" + locale, JSON.stringify({ ...next, memory: quizMemory })); } catch { /* ignore */ }
    if (key !== "who") return;
  }
  function continueToPhoto() {
    if (!quiz.who) {
      revealError(WHO_ERR[locale], "who-choice");
      return;
    }
    if (!names.some((n) => n.trim())) {
      revealError(t.errName, "recipient-name");
      return;
    }
    setError(null);
    if (!quizDoneRef.current) { quizDoneRef.current = true; trackFunnel("quiz_complete", locale); }
    if (isStart) setQuizActive(false);
    else setQuizStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const quizBlock = showQuiz ? (
    <section className="space-y-4" data-testid="quiz" data-step={quizStep}>
      <div className="space-y-1" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={quizStep < 1 ? 20 : 55} aria-label={QT.step(quizStep + 1)} data-testid="quiz-progress" data-pct={quizStep < 1 ? 20 : 55}>
        <div className="flex items-center justify-between text-[13px] font-extrabold text-pine">
          <span>{quizStep < 1 ? QT.step(quizStep + 1) : QT.last}</span>
          <span>{quizStep < 1 ? 20 : 55}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-pine/15">
          <div className="h-full rounded-full bg-gradient-to-r from-pine to-[#2E8B57] transition-[width] duration-500" style={{ width: (quizStep < 1 ? 20 : 55) + "%" }} />
        </div>
        <p className="text-center text-[13.5px] font-bold leading-snug text-pine" data-testid="quiz-effort">{QT.effort} · {QT.free}</p>
      </div>
      {quizStep < 1 ? (
        <>
          <RecipientLock
            locale={locale}
            who={quiz.who || ""}
            onWho={(v) => { setError(null); quizAdvance("who", v); }}
            name={names[0] || ""}
            onName={(v) => { if (v.trim()) setError(null); setNames((cur) => [v, ...cur.slice(1)]); }}
            message={message}
            onMessage={(v) => setMessage(v.slice(0, MAX_MESSAGE))}
            nameRef={nameRef}
          />
          <button type="button" data-testid="lockin-continue" onClick={continueToPhoto} className="btn btn-red !min-h-[64px] !text-2xl">
            {QT.cont}
          </button>
          <ProofLine text={F.proofLine} />
        </>
      ) : (
        <>
          <h1 className="text-center font-heading text-[28px] font-semibold leading-tight text-berry">{QT.photoTitle}</h1>
          {forLine ? <p className="text-center font-heading text-[22px] font-semibold text-pine" data-testid="for-name">{forLine}</p> : null}
          <p className="text-center text-[16px] font-bold leading-snug text-ink/80">{QT.photoSub}</p>
          {pickerBlock}
          {!samplePreview && (
            <button type="submit" data-testid="quiz-preview-cta" disabled={busy || makingPreview || !!prep || !photoReady} className="btn btn-red !min-h-[64px] !text-2xl disabled:opacity-50">
              {makingPreview ? t.painting : t.seePreview}
            </button>
          )}
          <ProofLine text={F.proofLine} />
          {!photoReady && <p className="text-center text-base font-bold text-ink/70">{U.needPhotoHint}</p>}
        </>
      )}
      {quizStep > 0 && !makingPreview ? (
        <button type="button" data-testid="quiz-back" onClick={() => setQuizStep(quizStep - 1)} className="mx-auto block min-h-[44px] px-4 text-[15px] font-bold text-pine underline underline-offset-4">
          {QT.back}
        </button>
      ) : null}
    </section>
  ) : null;
  const stepPct = showQuiz ? 15 + quizStep * 12 : pixFor || busy ? 100 : resultShowing || samplePreview ? 85 : photoReady ? 55 : 20;
  const stepLabel = showQuiz ? QT.progress : stepPct === 100 ? F.progress4 : stepPct === 85 ? F.progress3 : stepPct === 55 ? F.progress2 : F.progress1;
  const nameDisplay = names.map((n) => n.trim()).filter(Boolean).join(" & ") || U.defaultName;
  const ownTitle = fill(F.ownershipTitle, { names: nameDisplay });
  // Optional personalization AFTER the preview (never gates upload or checkout):
  // occasion / feeling chips + a memory line that becomes the dedication.
  const personalBlock = !bonus ? (
    <div className="rounded-2xl border-2 border-pine/25 bg-white/60 p-3" data-testid="personal-optional">
      <button type="button" data-testid="personal-toggle" aria-expanded={personalOpen} onClick={() => setPersonalOpen((o) => !o)} className="flex min-h-[48px] w-full items-center justify-between gap-2 text-left text-[17px] font-extrabold leading-tight text-pine">
        <span>{QT.personalTitle}</span>
        <span aria-hidden className={`text-2xl transition-transform ${personalOpen ? "rotate-45" : ""}`}>+</span>
      </button>
      {personalOpen && (
        <div className="space-y-3 pt-1">
          <p className="text-[14px] font-semibold leading-snug text-ink/75">{QT.personalSub}</p>
          {[QUIZ[1], QUIZ[4]].map((q) => (
            <div key={q.key} className="space-y-1.5">
              <p className="text-[15px] font-extrabold text-pine">{q.q}</p>
              <div className="flex flex-wrap gap-1.5">
                {q.options.map((o) => (
                  <button key={o.v} type="button" data-personal-option={q.key + ":" + o.v} onClick={() => quizAdvance(q.key, o.v)} className={"min-h-[44px] rounded-full border-2 px-3 text-[15px] font-bold leading-tight " + (quiz[q.key] === o.v ? "border-berry bg-white text-berry" : "border-pine/30 bg-paper text-pine")}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="space-y-1">
            <label htmlFor="personal-memory" className="block text-[15px] font-extrabold text-pine">{QT.memoryLabel}</label>
            <input id="personal-memory" type="text" value={quizMemory} maxLength={MAX_MESSAGE} placeholder={QT.memoryPh} className="field !min-h-[50px] !text-base" onChange={(e) => { setQuizMemory(e.target.value); if (e.target.value.trim()) setMessage(e.target.value.trim().slice(0, MAX_MESSAGE)); }} />
          </div>
        </div>
      )}
    </div>
  ) : null;
  const sampleView = samplePreview && !cartoon && !bonus ? (
    <section ref={sampleRef} className="space-y-2" data-testid="sample-preview">
      <h2 className="text-center font-heading text-[24px] font-semibold leading-tight text-pine" data-testid="for-name">{forLine || ownTitle}</h2>
      <p className="text-center text-[15px] font-bold leading-snug text-ink" data-testid="spec-line">{SPEC[locale]}</p>
      <p className="rounded-2xl bg-gold/30 px-3 py-1.5 text-center text-[14px] font-bold leading-snug text-pine">{U.sampleBanner}</p>
      <div className="rounded-2xl border-2 border-gold bg-paper p-1.5 text-center">
        <PreviewStage locale={locale} testId="animated-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={"/samples/sample-preview-" + locale + ".jpg"} alt={U.sampleChosen} draggable={false} className="mx-auto max-h-[58vh] w-full select-none object-contain" />
        </PreviewStage>
      </div>
      <p className="text-center text-[14px] font-bold leading-snug text-ink/80" data-testid="ownership-sub">{F.ownershipSub}</p>
      <button type="button" data-testid="result-buy" onClick={() => buy()} className="btn btn-green !min-h-[58px] !px-3 !text-[20px] leading-tight">
        {sendLabel || enBuyText}
      </button>
      <label htmlFor={pickId} data-testid="sample-own" className="btn btn-red !min-h-[60px] cursor-pointer !text-xl">{U.sampleOwn}</label>
      {isStart ? (
        <div className="space-y-1 rounded-2xl border-2 border-pine/30 bg-white p-2.5 text-center" data-testid="start-sample-price">
          <p className="text-[17px] font-extrabold leading-tight text-pine">{isDe ? F.startSampleLine : "Vídeo Completo em HD no Pix — " + qPixVideo.label}</p>
          <ProofLine text={F.proofLine} className="!text-[15px]" />
          <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} className="!text-[15px]" />
        </div>
      ) : (
        tierPicker(isPt ? ptTiers(pay) : enTiers)
      )}
      {closersEl}
    </section>
  ) : null;
  const pulseCls = pulse ? " mcv-pulse" : "";

  return (
    <>
    <form onSubmit={submit} className={`${resultShowing || samplePreview ? "space-y-3 pb-40" : "space-y-5"}${showSticky ? " pb-32" : ""}`} noValidate>
      {!bonus && <FunnelTracker event="create_view" lang={locale} />}
      {!bonus && (
        <ExitReminder
          locale={locale}
          disabled={makingPreview || !!cartoon || !!fallbackNote || busy || quizActive}
          onPreview={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            if (!photo) libraryRef.current?.click();
          }}
        />
      )}
      {!bonus && !showQuiz && <HeadStartBar pct={stepPct} label={stepLabel} />}
      {resultShowing ? (
        <div className="space-y-1 text-center">
          <h1 className="font-heading text-[26px] font-semibold leading-tight text-pine sm:text-3xl" data-testid="for-name">{forLine || ownTitle}</h1>
          <p className="text-[14px] font-bold leading-snug text-ink/80" data-testid="ownership-sub">{F.ownershipSub}</p>
          <p className="text-[15px] font-extrabold leading-snug text-berry" data-testid="reaction-line">{REACTION[locale]}</p>
        </div>
      ) : (
        (isStart && !bonus) || showQuiz ? null : <h1 className="font-heading text-3xl font-semibold text-berry">{bonus ? t.bonusTitle : t.title}</h1>
      )}
      {!bonus && !isStart && !resultShowing && !showQuiz && <ProofLine text={F.proofLine} className="-mt-3" />}
      {second && !bonus && (
        <p data-testid="second-banner" className="rounded-2xl border-2 border-pine bg-white px-3 py-2 text-center text-[16px] font-extrabold leading-snug text-pine">🎁 Seu 2º filme pela metade do preço: {money(second.cents, "brl")} no Pix</p>
      )}
      {bonus && <p className="text-xl font-bold text-pine">{t.bonusIntro}</p>}
      {isPt && !isStart && !bonus && !resultShowing && <PtTrustLines items={trustItems} />}

      {cartoon && !bonus && (
        <section className="space-y-3">
          <div className="rounded-2xl border-2 border-gold bg-paper p-1.5 text-center">
            <PreviewStage locale={locale} testId="animated-preview" moving={!!clipUrl} pending={clipPending}>
            {clipUrl ? (
              <video
                src={clipUrl}
                poster={cartoon.previewUrl}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                aria-label={t.previewAlt}
                data-testid="moving-preview"
                onLoadedData={onPreviewShown}
                onContextMenu={(e) => e.preventDefault()}
                onError={() => setClipUrl(null)}
                className="mx-auto max-h-[58vh] w-full select-none object-contain"
                style={{ WebkitTouchCallout: "none" }}
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={cartoon.previewUrl}
                alt={t.previewAlt}
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                onLoad={onPreviewShown}
                onError={() => {
                  clearCartoon();
                  setFallbackNote(U.retryNote);
                }}
                className="mx-auto max-h-[58vh] w-full select-none object-contain"
                style={{ WebkitTouchCallout: "none" }}
              />
            )}
            </PreviewStage>
          </div>
          <p className="text-center text-[15px] font-bold leading-snug text-ink" data-testid="spec-line">{SPEC[locale]}</p>
          {closersEl}
          {isStart ? (isDe ? deStartBuyBlock : startBuyBlock) : isPt ? ptBuyBlock : <div className="space-y-2" data-testid="en-buy">
            <ProofLine text={F.proofLine} />
            {tierPicker(enTiers)}
            {expressFor(product === "photo" ? PRICE.photo : PRICE.video + (bundle ? PRICE.bundleAddOn : 0))}
            <button
              ref={buyBtnRef}
              type="button"
              data-testid="result-buy"
              onClick={() => (product === "photo" ? void goToCheckout("photo") : buy())}
              disabled={busy}
              className="btn btn-red !min-h-[58px] !px-3 !text-[22px] leading-tight disabled:opacity-70 sm:!text-2xl"
            >
              {busy ? t.oneMoment : enBuyText}
            </button>
            <ProofLine text={F.proofLine} className="!text-[15px]" />
            <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} className="!text-[15px]" />
            <p className="text-center text-base font-bold text-pine" data-testid="express-pay">🔒 {t.trust}</p>
            <p className="text-center text-[13px] font-bold text-ink/70">{locale === "es" ? "Apple Pay · Google Pay · tarjeta en el pago seguro" : "Apple Pay · Google Pay · card at secure checkout"}</p>
            {emailBlock}
          </div>}
          {personalBlock}
          <button type="button" onClick={clearCartoon} className="mx-auto block min-h-[48px] px-4 py-2 text-lg font-bold text-pine underline underline-offset-4">
            {t.change}
          </button>
        </section>
      )}

      {showForm && isStart && !bonus && !showQuiz && !samplePreview && (
        <section className="space-y-2.5 rounded-3xl border-4 border-gold bg-paper p-3 shadow-sm" data-testid="start-configurator">
          {startHeader}
          {forLine ? <p className="text-center font-heading text-[22px] font-semibold text-pine" data-testid="for-name">{forLine}</p> : null}
          {!recipientName ? (
            <RecipientLock
              locale={locale}
              who={quiz.who || ""}
              onWho={(v) => { setError(null); quizAdvance("who", v); }}
              name={names[0] || ""}
              onName={(v) => { if (v.trim()) setError(null); setNames((cur) => [v, ...cur.slice(1)]); }}
              message={message}
              onMessage={(v) => setMessage(v.slice(0, MAX_MESSAGE))}
              nameRef={nameRef}
            />
          ) : null}
          {pickerBlock}
          {!fallbackNote && !samplePreview && (
            <button type="submit" data-testid="start-cta" disabled={busy || makingPreview || !!prep || !photoReady} aria-disabled={!photoReady} className={`btn btn-red !min-h-[60px] whitespace-nowrap ${isDe ? "!px-2 !text-[18px]" : "!text-[22px]"} disabled:opacity-50${pulseCls}`}>
              {makingPreview ? t.painting : U.previewCta}
            </button>
          )}
          <ProofLine text={F.proofLine} className="!text-[15px]" />
          <p className="text-center text-sm font-bold text-pine">{isDe ? F.startFree : "Grátis · sem cadastro · pague só se amar"}</p>
        </section>
      )}

      {quizBlock}

      {showForm && !isStart && !showQuiz && !samplePreview && (
        <section className="space-y-3" data-testid="create-photo">
          <RecipientLock
            locale={locale}
            who={quiz.who || ""}
            onWho={(v) => { setError(null); quizAdvance("who", v); }}
            name={names[0] || ""}
            onName={(v) => { if (v.trim()) setError(null); setNames((cur) => [v, ...cur.slice(1)]); }}
            message={message}
            onMessage={(v) => setMessage(v.slice(0, MAX_MESSAGE))}
            nameRef={nameRef}
          />
          <h2 className="font-heading text-2xl font-semibold text-pine">{t.s1}</h2>
          {pickerBlock}
        </section>
      )}

      {sampleView}

      {error && (
        <div ref={errorRef} id="form-error" role="alert" className="scroll-mt-24 rounded-2xl border-2 border-berry bg-white p-4 text-xl font-bold text-berry-dark">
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

      <ProgressOverlay locale={locale} prep={prep ? { label: prep.label, pct: prep.pct } : null} making={makingPreview} />
      {!bonus && showForm && makingPreview && <ChristmasLoader mode="preview" names={names} locale={locale} title={t.loadingPreview} />}

      {!bonus && showForm && fallbackNote && (
        <div role="alert" data-testid="preview-retry" className="space-y-3 rounded-3xl border-4 border-gold bg-white p-4 text-center">
          <p className="text-3xl" aria-hidden>🎄</p>
          <h2 className="font-heading text-2xl font-semibold leading-tight text-pine">{U.retryTitle}</h2>
          <p className="text-lg leading-snug text-ink/85">{fallbackNote}</p>
          {photo ? (
            <button type="button" data-testid="retry-preview" onClick={() => void makePreview()} disabled={makingPreview} className="btn btn-green !min-h-[60px] !text-xl disabled:opacity-70">{U.retryBtn}</button>
          ) : null}
          <label htmlFor={pickId} data-testid="retry-other-photo" onClick={() => setFallbackNote(null)} className="flex min-h-[56px] w-full cursor-pointer items-center justify-center rounded-2xl border-4 border-pine bg-white px-3 text-lg font-bold text-pine">{U.otherPhoto}</label>
        </div>
      )}

      {!bonus && showForm && !fallbackNote && !showQuiz && (
        <>
          {!isStart && !samplePreview && (
            <>
              <button type="submit" data-testid="create-cta" disabled={busy || makingPreview || !!prep || !photoReady} className={`btn btn-red !min-h-[80px] !text-3xl disabled:opacity-50${pulseCls}`}>
                {makingPreview ? t.painting : t.seePreview}
              </button>
              <ProofLine text={F.proofLine} />
              {!photoReady && <p className="text-center text-base font-bold text-ink/70">{U.needPhotoHint}</p>}
              <p className="text-center text-lg">{t.reassure}</p>
            </>
          )}
        </>
      )}
      {(resultShowing || samplePreview) && isPt && (
        <div data-testid="pix-sticky" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-gold bg-paper/95 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.18)] backdrop-blur">
          <div className="mx-auto flex max-w-md gap-2">
            <button type="button" data-testid="pix-sticky-cta" onClick={() => ptMain("pix")} disabled={busy} className="btn btn-green !min-h-[56px] flex-1 !px-2 !text-[17px] !leading-tight disabled:opacity-70">
              {busy ? t.oneMoment : stickyPixText}
            </button>
            {supportWa ? (
              <a href={`https://wa.me/${supportWa}?text=${encodeURIComponent(waHelpText)}`} target="_blank" rel="noopener noreferrer" data-testid="wa-help" className={helpBtnCls}>{helpInner}</a>
            ) : (
              <button type="button" onClick={() => setHelpOpen(true)} data-testid="wa-help" className={helpBtnCls}>{helpInner}</button>
            )}
          </div>
          <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} small className="mx-auto mt-1 max-w-md" />
        </div>
      )}
      {(resultShowing || samplePreview) && !isPt && (
        <div
          data-testid="sticky-buy"
          className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-gold bg-paper/95 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.18)] backdrop-blur"
        >
          <button
            type="button"
            onClick={() => (product === "photo" ? void goToCheckout("photo") : buy())}
            disabled={busy}
            className="btn btn-red !min-h-[56px] !px-3 !text-[22px] leading-tight disabled:opacity-70 sm:!text-2xl"
          >
            {busy ? t.oneMoment : enBuyText}
          </button>
          <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} small className="mt-1" />
        </div>
      )}
      {showSticky && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-gold bg-paper/95 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.18)] backdrop-blur">
          <button type="button" data-testid="sticky-preview" onClick={() => void makePreview()} disabled={busy} className={`btn btn-red !min-h-[68px] !px-3 !text-xl disabled:opacity-70${pulseCls}`}>
            {t.seePreview}
          </button>
        </div>
      )}
      {!bonus && showForm && !fallbackNote && !showQuiz && (
        <p className="text-center text-lg">
          {t.sale} · {t.movie}
        </p>
      )}
    </form>
    {pixFor && cartoon && (
      <PixInline
        open
        onClose={() => setPixFor(null)}
        onCard={() => { const prod = pixFor; setPixFor(null); void goToCheckout(prod, "card"); }}
        previewId={cartoon.previewId}
        names={names.map((n) => n.trim()).filter(Boolean)}
        message={message.trim()}
        product={pixFor}
        bundle={pixFor === "video" && bundle}
        offer={pixFor === "video" ? offer : "default"}
        variant={variant}
        email={email.trim()}
        whatsapp={whatsapp}
        priceLabel={ptQuote(pixFor, pixFor === "video" && bundle, "pix").label + " no Pix"}
        iofNote={ptQuote(pixFor, pixFor === "video" && bundle, "pix").iof > 0 ? "(+ " + ptQuote(pixFor, pixFor === "video" && bundle, "pix").iofLabel + " de IOF do seu banco)" : undefined}
        admin={admin || undefined}
        demo={pixDemo}
        secondOf={pixFor === "video" && !bundle && second ? second.id : undefined}
        closers={{ deadline: F.deadlineLine, guarantee: F.guaranteeLine }}
      />
    )}
    {helpOpen && (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50" role="dialog" aria-modal="true" aria-label="Ajuda" onClick={() => setHelpOpen(false)}>
        <div className="w-full max-w-md space-y-2 rounded-t-[28px] border-t-4 border-gold bg-cream px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()} data-testid="help-sheet">
          <h2 className="font-heading text-2xl font-semibold text-pine">Precisa de ajuda? 💬</h2>
          <ul className="space-y-1 text-base">
            <li>• <b>Pix:</b> copie o código, abra o app do banco → Pix Copia e Cola → pague. Confirmamos sozinhos.</li>
            <li>• <b>Entrega:</b> o vídeo chega no seu e-mail em poucos minutos.</li>
            <li>• <b>Não amou?</b> Devolvemos seu dinheiro.</li>
          </ul>
          <a href={`mailto:${process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@magicchristmasvideo.shop"}?subject=${encodeURIComponent("Ajuda - Vídeo Mágico de Natal")}`} className="btn btn-green !min-h-[52px] !text-lg">Falar com a gente por e-mail</a>
          <button type="button" onClick={() => setHelpOpen(false)} className="mx-auto block min-h-[44px] font-bold text-pine underline">Fechar</button>
        </div>
      </div>
    )}
    </>
  );
}
