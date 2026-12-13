"use client";

import { useEffect, useRef, useState } from "react";
import { checkPhotoClient, isEmail } from "@/lib/validate";
import FunnelTracker, { trackFunnel } from "@/components/FunnelTracker";
import ChristmasLoader from "@/components/ChristmasLoader";
import ExitReminder from "@/components/ExitReminder";
import { pixelTrack, pixelTrackCustom } from "@/lib/pixel";
import { currencyFor, pricesFor, qLang, type Locale } from "@/lib/locale";
import { ptQuote, type Pay } from "@/lib/ptbr";
import { normalizeWhatsapp } from "@/lib/whatsapp";
import PtTrustLines from "@/components/PtTrustLines";

const MAX_NAMES = 3;
const MAX_MESSAGE = 120;

type SavedPreview = { previewId: string; previewUrl: string; names: string; email: string };

const T = {
  en: {
    title: "Make Your Video",
    bonusTitle: "Make Your Second Video",
    bonusIntro: "Your second video is already paid for. Choose a different photo and type new names.",
    bonusUsed: "This second video has already been made.",
    bonusSee: "See my second video",
    bonusInvalid: "This second video link is not valid. Please use the button in your email.",
    bonusSubmit: "Make My Second Video",
    previewTitle: "Here is your free preview!",
    previewAlt: "Your free storybook Christmas preview",
    buy: "Get My Video — $39.99",
    buyBundle: "Get Both Videos — $59.98",
    bundle: "Add a second video for $19.99 (total $59.98)",
    trust: "Secure Stripe checkout · 100% satisfaction guarantee",
    photoOnly: "Just want the photo? $14.99",
    payNote: "Next you will pay on a safe Stripe page. Love it or your money back.",
    change: "Change my photo or names",
    s1: "1. Your photo",
    chosen: "Photo chosen:",
    chosenAlt: "Your chosen photo",
    choose: "Choose a Photo",
    chooseOther: "Choose a Different Photo",
    take: "Take a Photo Now",
    types: "JPG, PNG, HEIC or WebP. Up to 10 MB.",
    s2: "2. Who is it for?",
    name: "Name",
    nameHelp: "Names for the movie (people or pets)",
    emailLabel: "Where should we send your video?",
    emailHelp: "No spam, ever. We only email your preview and video.",
    reassure: "Free preview · No payment yet · Takes 30 seconds",
    addMsg: "Add a personal message (optional)",
    addName: "Add Another Name",
    msg: "A short message (optional)",
    msgPh: "Merry Christmas! We love you.",
    letters: (n: number) => `${n} of ${MAX_MESSAGE} letters`,
    s3: "3. Where should we send it?",
    email: "Your email",
    oneMoment: "One moment...",
    fallbackBuy: "Continue to checkout — $39.99",
    fallbackBuyBundle: "Continue to checkout — both videos $59.98",
    painting: "Painting...",
    seePreview: "See My Free Preview",
    freeFirst: "See your free preview first — pay only if you love it.",
    skip: "Skip preview and go straight to checkout",
    sale: "$39.99 one time",
    movie: "Your own Christmas movie, ready tonight",
    errPhoto: "Please choose a photo first.",
    errName: "Please type at least one name.",
    errEmail: "Please check your email address. It should look like name@example.com.",
    errGeneric: "Something went wrong. Please try again.",
    errNet: "We could not connect. Please check your internet and try again.",
    noPreview: "We could not make your preview right now. You can still make your full video now.",
    noShow: "We could not show your preview. You can still make your full video now.",
  },
  es: {
    title: "Haz tu video",
    bonusTitle: "Haz tu segundo video",
    bonusIntro: "Tu segundo video ya está pagado. Elige otra foto y escribe nombres nuevos.",
    bonusUsed: "Este segundo video ya fue creado.",
    bonusSee: "Ver mi segundo video",
    bonusInvalid: "Este enlace del segundo video no es válido. Usa el botón de tu correo.",
    bonusSubmit: "Hacer mi segundo video",
    previewTitle: "¡Aquí está tu vista previa gratis!",
    previewAlt: "Tu vista previa gratis de Navidad",
    buy: "Quiero mi video — $39.99",
    buyBundle: "Quiero los dos videos — $59.98",
    bundle: "Agrega un segundo video por $19.99 (total $59.98)",
    trust: "Pago seguro con Stripe · Garantía de satisfacción del 100%",
    photoOnly: "¿Solo quieres la foto? $14.99",
    payNote: "Después pagarás en una página segura de Stripe. Si no te encanta, te devolvemos tu dinero.",
    change: "Cambiar mi foto o los nombres",
    s1: "1. Tu foto",
    chosen: "Foto elegida:",
    chosenAlt: "Tu foto elegida",
    choose: "Elegir una foto",
    chooseOther: "Elegir otra foto",
    take: "Tomar una foto ahora",
    types: "JPG, PNG, HEIC o WebP. Hasta 10 MB.",
    s2: "2. ¿Para quién es?",
    name: "Nombre",
    nameHelp: "Nombres para la película (personas o mascotas)",
    emailLabel: "¿A qué correo enviamos tu video?",
    emailHelp: "Sin spam. Solo te enviamos tu vista previa y tu video.",
    reassure: "Vista previa gratis · Sin pago todavía · Toma 30 segundos",
    addMsg: "Agregar un mensaje personal (opcional)",
    addName: "Agregar otro nombre",
    msg: "Un mensaje corto (opcional)",
    msgPh: "¡Feliz Navidad! Te queremos.",
    letters: (n: number) => `${n} de ${MAX_MESSAGE} letras`,
    s3: "3. ¿A dónde te lo enviamos?",
    email: "Tu correo electrónico",
    oneMoment: "Un momento...",
    fallbackBuy: "Continuar al pago — $39.99",
    fallbackBuyBundle: "Continuar al pago — los dos videos $59.98",
    painting: "Pintando...",
    seePreview: "Ver mi vista previa gratis",
    freeFirst: "Primero mira tu vista previa gratis — paga solo si te encanta.",
    skip: "Saltar la vista previa e ir directo al pago",
    sale: "$39.99 pago único",
    movie: "Tu propia película de Navidad, lista esta noche",
    errPhoto: "Primero elige una foto.",
    errName: "Escribe al menos un nombre.",
    errEmail: "Revisa tu correo electrónico. Debe verse así: nombre@ejemplo.com.",
    errGeneric: "Algo salió mal. Inténtalo de nuevo.",
    errNet: "No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo.",
    noPreview: "No pudimos hacer tu vista previa ahora. Todavía puedes hacer tu video completo.",
    noShow: "No pudimos mostrar tu vista previa. Todavía puedes hacer tu video completo.",
  },
  "pt-br": {
    title: "Faça seu vídeo",
    bonusTitle: "Faça seu segundo vídeo",
    bonusIntro: "Seu segundo vídeo já está pago. Escolha outra foto e escreva nomes novos.",
    bonusUsed: "Este segundo vídeo já foi feito.",
    bonusSee: "Ver meu segundo vídeo",
    bonusInvalid: "Este link do segundo vídeo não é válido. Use o botão do seu e-mail.",
    bonusSubmit: "Fazer meu segundo vídeo",
    previewTitle: "Aqui está sua prévia grátis!",
    previewAlt: "Sua prévia grátis de Natal",
    buy: "Quero meu vídeo — R$ 99,90",
    buyBundle: "Quero os dois vídeos — R$ 149,80",
    bundle: "Adicione um segundo vídeo por R$ 49,90 (total R$ 149,80)",
    trust: "Pagamento seguro com Stripe · Garantia de satisfação de 100%",
    photoOnly: "Só quer a foto? R$ 49,90",
    payNote: "Em seguida você paga numa página segura da Stripe. Amou ou seu dinheiro de volta.",
    change: "Trocar minha foto ou os nomes",
    s1: "1. Sua foto",
    chosen: "Foto escolhida:",
    chosenAlt: "Sua foto escolhida",
    choose: "Escolher uma foto",
    chooseOther: "Escolher outra foto",
    take: "Tirar uma foto agora",
    types: "JPG, PNG, HEIC ou WebP. Até 10 MB.",
    s2: "2. Para quem é?",
    name: "Nome",
    nameHelp: "Nomes para o filme (pessoas ou pets)",
    emailLabel: "Para qual e-mail mandamos seu vídeo?",
    emailHelp: "Nada de spam. Só mandamos sua prévia e seu vídeo.",
    reassure: "Prévia grátis · Sem pagamento ainda · Leva 30 segundos",
    addMsg: "Adicionar uma mensagem pessoal (opcional)",
    addName: "Adicionar outro nome",
    msg: "Uma mensagem curta (opcional)",
    msgPh: "Feliz Natal! Amamos você.",
    letters: (n: number) => `${n} de ${MAX_MESSAGE} letras`,
    s3: "3. Para onde mandamos?",
    email: "Seu e-mail",
    oneMoment: "Um momento...",
    fallbackBuy: "Continuar para o pagamento — R$ 99,90",
    fallbackBuyBundle: "Continuar para o pagamento — os dois vídeos R$ 149,80",
    painting: "Pintando...",
    seePreview: "Ver minha prévia grátis",
    freeFirst: "Veja sua prévia grátis primeiro — pague só se amar.",
    skip: "Pular a prévia e ir direto para o pagamento",
    sale: "Foto a partir de R$ 49,90 · Vídeo R$ 99,90 · 10% OFF no Pix",
    movie: "Seu próprio filme de Natal, pronto hoje à noite",
    errPhoto: "Primeiro escolha uma foto.",
    errName: "Escreva pelo menos um nome.",
    errEmail: "Confira seu e-mail. Ele deve ficar assim: nome@exemplo.com.",
    errGeneric: "Algo deu errado. Tente de novo.",
    errNet: "Não conseguimos conectar. Confira sua internet e tente de novo.",
    noPreview: "Não conseguimos fazer sua prévia agora. Ainda dá para fazer seu vídeo completo.",
    noShow: "Não conseguimos mostrar sua prévia. Ainda dá para fazer seu vídeo completo.",
  },
};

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

export default function CreateForm({ locale }: { locale: Locale }) {
  const t = T[locale];
  const STORE_KEY = locale === "en" ? "mcv:lastPreview" : `mcv:lastPreview:${locale}`;
  const PRICE = pricesFor(locale);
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

  function checkDetails(needPhoto: boolean, needEmail = true): string[] | null {
    const cleanNames = names.map((n) => n.trim()).filter(Boolean);
    if (needPhoto && !photo && !cartoon) {
      setError(t.errPhoto);
      return null;
    }
    if (cleanNames.length === 0) {
      setError(t.errName);
      return null;
    }
    if (needEmail && !isEmail(email.trim())) {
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
      else if (photo && !isEmail(email.trim())) focusField(emailRef.current);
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
      fd.append("email", email.trim());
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
      setError("Confira seu WhatsApp. Ex.: (11) 99999-9999.");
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
      <span>{isPt ? `Adicionar 2º vídeo por +${pay === "pix" ? "R$ 44,91" : "R$ 49,90"} (total ${ptQuote("video", true, pay).label}${pay === "pix" ? " no Pix" : ""})` : t.bundle}</span>
    </label>
  );

  const emailBlock = (
    <div>
      <label htmlFor="email" className="mb-1 block text-xl font-bold">{t.emailLabel}</label>
      <input
        ref={emailRef}
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        className="field"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <p className="mt-1 text-lg">{t.emailHelp}</p>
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
          <p className="mt-1 text-lg">{t.letters(message.length)}</p>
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
        <b className="text-pine">{q.label} no Pix</b> <span className="text-base text-ink/70">(+ {q.iofLabel} IOF = {q.totalLabel} total)</span>
      </>
    ) : (
      <b className="text-pine">{q.label}</b>
    );
  const waBlock = isPt ? (
    <div>
      <label htmlFor="whatsapp" className="mb-1 block text-xl font-bold">Receba por e-mail e WhatsApp</label>
      <input
        id="whatsapp"
        name="whatsapp"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        className="field !text-base"
        value={whatsapp}
        placeholder="WhatsApp (opcional) — ex: (11) 99999-9999"
        onChange={(e) => setWhatsapp(e.target.value)}
      />
      <p className="mt-1 text-lg">Opcional. Só usamos para te mandar o link do seu vídeo.</p>
    </div>
  ) : null;
  const payBlock = isPt ? (
    <fieldset className="space-y-2" data-testid="pay-choice">
      <legend className="mb-1 text-xl font-bold">Como você quer pagar?</legend>
      <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-4 p-3 ${pay === "pix" ? "border-pine bg-white" : "border-pine/25 bg-white/60"}`}>
        <input type="radio" name="pay" checked={pay === "pix"} onChange={() => setPay("pix")} className="mt-1.5 h-5 w-5 shrink-0 accent-[#165B33]" />
        <span className="text-lg leading-snug">
          <b>Pix</b> <span className="ml-1 inline-block rounded-full bg-pine px-2 py-0.5 text-sm font-extrabold uppercase text-white">10% OFF no Pix</span>
          <br />
          <span className="text-base text-ink/75">Preço com desconto. Seu banco soma 3,5% de IOF (compra internacional).</span>
        </span>
      </label>
      <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-4 p-3 ${pay === "card" ? "border-pine bg-white" : "border-pine/25 bg-white/60"}`}>
        <input type="radio" name="pay" checked={pay === "card"} onChange={() => setPay("card")} className="mt-1.5 h-5 w-5 shrink-0 accent-[#165B33]" />
        <span className="text-lg leading-snug">
          <b>Cartão / Apple Pay / Google Pay</b>
          <br />
          <span className="text-base text-ink/75">Preço normal, sem IOF extra no valor mostrado.</span>
        </span>
      </label>
    </fieldset>
  ) : null;
  const ptVideoBtnText = bundle ? `Quero os dois vídeos — ${qVideo.label}` : `Quero meu vídeo — ${qVideo.label}`;
  const ptBuyBlock = isPt ? (
    <div className="space-y-3" data-testid="pt-buy">
      {payBlock}
      <div className="rounded-3xl border-4 border-berry bg-paper p-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-heading text-2xl font-semibold text-berry">📸 Foto Mágica</h2>
          <span className="rounded-full bg-berry px-2.5 py-0.5 text-sm font-extrabold text-white">Comece por aqui</span>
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
          {busy ? t.oneMoment : `Quero a foto — ${qPhoto.label}`}
        </button>
        <p className="mt-2 text-base font-bold text-pine">Depois, faça o upgrade para vídeo por +{ptQuote("upgrade", false, "card").label}{pay === "pix" ? ` (${qUpg.label} no Pix)` : ""}.</p>
      </div>
      <div className="rounded-3xl border-4 border-pine bg-paper p-3">
        <h2 className="font-heading text-2xl font-semibold text-pine">🎬 Vídeo Completo</h2>
        <p className="text-xl">{priceLine(qVideo)}</p>
        {bundleBox}
        <button type="button" onClick={() => void goToCheckout("video")} disabled={busy} className="btn btn-green mt-1 !min-h-[58px] !px-3 !text-xl leading-tight disabled:opacity-70">
          {busy ? t.oneMoment : ptVideoBtnText}
        </button>
      </div>
      {waBlock}
      <PtTrustLines />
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
      {isPt && !bonus && !resultShowing && <PtTrustLines />}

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
            {!bonus && emailBlock}
            {!bonus && waBlock}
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
          {busy && <ChristmasLoader mode="video" names={names} locale={locale} />}
          <button type="submit" disabled={busy || bonus.state === "checking"} className="btn btn-red !min-h-[80px] !text-2xl disabled:opacity-70">
            {busy ? t.oneMoment : t.bonusSubmit}
          </button>
          {messageBlock}
        </>
      )}

      {!bonus && showForm && makingPreview && <ChristmasLoader mode="preview" names={names} locale={locale} />}

      {!bonus && showForm && fallbackNote && (
        <div className="space-y-2">
          <p role="status" className="px-1 text-center text-lg text-ink/80">
            {fallbackNote}
          </p>
          {payBlock}
          {bundleBox}
          <button type="button" onClick={() => void goToCheckout("video")} disabled={busy} className="btn btn-red !min-h-[80px] !text-2xl disabled:opacity-70">
            {busy ? t.oneMoment : isPt ? `Continuar para o pagamento — ${qVideo.label}` : bundle ? t.fallbackBuyBundle : t.fallbackBuy}
          </button>
          {isPt ? <PtTrustLines /> : <p className="text-center text-base font-bold text-pine">🔒 {t.trust}</p>}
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
              <p className="font-bold text-pine">Pular a prévia e ir direto para o pagamento:</p>
              <button type="button" onClick={() => void goToCheckout("video", "pix")} disabled={busy || makingPreview} className="mx-1 min-h-[48px] underline">
                Vídeo no Pix — {ptQuote("video", false, "pix").label} (10% OFF)
              </button>
              <button type="button" onClick={() => void goToCheckout("video", "card")} disabled={busy || makingPreview} className="mx-1 min-h-[48px] underline">
                Vídeo no cartão — {ptQuote("video", false, "card").label}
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
            {busy ? t.oneMoment : isPt ? "Escolher foto ou vídeo ↑" : bundle ? t.buyBundle : t.buy}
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
