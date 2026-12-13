"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ChristmasLoader from "@/components/ChristmasLoader";
import ShareButton from "@/components/ShareButton";
import { pixelPurchaseOnce, pixelTrack } from "@/lib/pixel";
import { currencyFor, localePath, pricesFor, qLang, toLocale, type Locale } from "@/lib/locale";
import { ptQuote } from "@/lib/ptbr";
import { waLink, waMessage } from "@/lib/whatsapp";

type Status = "awaiting_payment" | "paid" | "processing" | "ready" | "failed" | "missing";

const T = {
  en: {
    ready: "Your video is ready!",
    photoReady: "Your Christmas photo is ready!",
    download: "Download My Video",
    downloadPhoto: "Download My Photo",
    emailed: "We also emailed it to you.",
    bonusTitle: "You have a second video included",
    bonusText: "Use a different photo and new names.",
    bonusBtn: "Create Your Second Video (Already Paid!)",
    upTitle: "Watch it come alive!",
    upText: "Turn this exact photo into an animated Christmas video with music and falling snow.",
    upBtn: "Upgrade to the animated video for just $25.00 more",
    upDone: "Your animated video is on its way!",
    upSee: "See my video",
    trust: "Secure Stripe checkout · 100% satisfaction guarantee",
    failed: "Sorry, something went wrong",
    missing: "We could not find your order",
    help1: "Please email us",
    help2: "and we will fix it or give your money back. Keep this web page address handy so we can find your order.",
    at: "at",
    home: "Back to Home",
    keepOpen: "Please keep this page open. We will also email you.",
    oneMoment: "One moment...",
    photoAlt: "Your Christmas photo",
    err: "Something went wrong. Please try again.",
  },
  es: {
    ready: "¡Tu video está listo!",
    photoReady: "¡Tu foto de Navidad está lista!",
    download: "Descargar mi video",
    downloadPhoto: "Descargar mi foto",
    emailed: "También te lo enviamos por correo.",
    bonusTitle: "Tienes un segundo video incluido",
    bonusText: "Usa otra foto y nombres nuevos.",
    bonusBtn: "Crear mi segundo video (¡ya está pagado!)",
    upTitle: "¡Mira cómo cobra vida!",
    upText: "Convierte esta misma foto en un video animado de Navidad con música y nieve.",
    upBtn: "Mejóralo al video animado por solo $25.00 más",
    upDone: "¡Tu video animado ya viene en camino!",
    upSee: "Ver mi video",
    trust: "Pago seguro con Stripe · Garantía de satisfacción del 100%",
    failed: "Lo sentimos, algo salió mal",
    missing: "No encontramos tu pedido",
    help1: "Escríbenos",
    help2: "y lo arreglamos o te devolvemos tu dinero. Guarda la dirección de esta página para que podamos encontrar tu pedido.",
    at: "a",
    home: "Volver al inicio",
    keepOpen: "Mantén esta página abierta. También te enviaremos un correo.",
    oneMoment: "Un momento...",
    photoAlt: "Tu foto de Navidad",
    err: "Algo salió mal. Inténtalo de nuevo.",
  },
  "pt-br": {
    ready: "Seu vídeo está pronto!",
    photoReady: "Sua foto de Natal está pronta!",
    download: "Baixar meu vídeo",
    downloadPhoto: "Baixar minha foto",
    emailed: "Também mandamos para o seu e-mail.",
    bonusTitle: "Você tem um segundo vídeo incluído",
    bonusText: "Use outra foto e nomes novos.",
    bonusBtn: "Criar meu segundo vídeo (já está pago!)",
    upTitle: "Veja ganhar vida!",
    upText: "Transforme esta mesma foto em um vídeo de Natal animado, com música e neve caindo.",
    upBtn: "Transformar em vídeo animado por só mais R$ 50,00",
    upDone: "Seu vídeo animado já está a caminho!",
    upSee: "Ver meu vídeo",
    trust: "Pagamento seguro com Stripe · Garantia de satisfação de 100%",
    failed: "Desculpe, algo deu errado",
    missing: "Não encontramos seu pedido",
    help1: "Mande um e-mail para nós",
    help2: "e a gente resolve ou devolve seu dinheiro. Guarde o endereço desta página para encontrarmos seu pedido.",
    at: "em",
    home: "Voltar ao início",
    keepOpen: "Deixe esta página aberta. Também vamos te mandar um e-mail.",
    oneMoment: "Um momento...",
    photoAlt: "Sua foto de Natal",
    err: "Algo deu errado. Tente de novo.",
  },
};

export default function Processing({ params }: { params: { orderId: string } }) {
  const [status, setStatus] = useState<Status>("awaiting_payment");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [names, setNames] = useState<string[]>([]);
  const [locale, setLocale] = useState<Locale>("en");
  const [product, setProduct] = useState<"video" | "photo">("video");
  const [bonusUrl, setBonusUrl] = useState<string | null>(null);
  const [upgradeAvailable, setUpgradeAvailable] = useState(false);
  const [upgradedTo, setUpgradedTo] = useState<string | null>(null);
  const [upBusy, setUpBusy] = useState(false);
  const [upErr, setUpErr] = useState<string | null>(null);
  const [wa, setWa] = useState<string | null>(null);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

  useEffect(() => {
    try {
      const ql = new URLSearchParams(window.location.search).get("lang");
      if (ql) setLocale(toLocale(ql));
    } catch {
      // ignore
    }
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const res = await fetch(`/api/orders/${params.orderId}`, { cache: "no-store" });
        if (res.status === 404) {
          if (!stop) setStatus("missing");
          return;
        }
        const data = await res.json();
        if (stop) return;
        setStatus(data.status);
        if (data.locale === "es" || data.locale === "en" || data.locale === "pt-br") setLocale(data.locale);
        if (data.product === "photo") setProduct("photo");
        if (Array.isArray(data.names)) setNames(data.names);
        if (data.downloadUrl) setDownloadUrl(data.downloadUrl);
        setBonusUrl(typeof data.bonusUrl === "string" ? data.bonusUrl : null);
        setWa(typeof data.whatsapp === "string" ? data.whatsapp : null);
        setUpgradeAvailable(!!data.upgradeAvailable);
        setUpgradedTo(typeof data.upgradedTo === "string" ? data.upgradedTo : null);
        if (data.paid && typeof data.amountCents === "number") pixelPurchaseOnce(params.orderId, data.amountCents, data.locale ?? "en");
        if (data.status === "ready" || data.status === "failed") return;
      } catch {
        /* keep trying */
      }
      timer = setTimeout(poll, 5000);
    }
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [params.orderId]);

  const t = T[locale];
  const q = qLang(locale);

  async function startUpgrade(pay: "pix" | "card" = "card") {
    if (upBusy) return;
    setUpBusy(true);
    setUpErr(null);
    try {
      const res = await fetch("/api/checkout/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: params.orderId, pay }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setUpErr(data.error || t.err);
        setUpBusy(false);
        return;
      }
      if (String(data.url).startsWith("http")) {
        pixelTrack("InitiateCheckout", { value: typeof data.value === "number" ? data.value : pricesFor(locale).upgrade / 100, currency: currencyFor(locale).toUpperCase(), content_name: "Video upgrade", language: locale });
      }
      setTimeout(() => {
        window.location.href = data.url;
      }, 250);
    } catch {
      setUpErr(t.err);
      setUpBusy(false);
    }
  }

  if (status === "ready" && downloadUrl) {
    const isPhoto = product === "photo";
    return (
      <div className="space-y-5 pt-4 text-center">
        <div className="text-6xl" aria-hidden>🎁</div>
        <h1 className="font-heading text-4xl font-semibold text-pine">{isPhoto ? t.photoReady : t.ready}</h1>
        {isPhoto && (
          <div className="card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${downloadUrl}?inline=1`} alt={t.photoAlt} className="mx-auto max-h-[55vh] w-auto rounded-xl" />
          </div>
        )}
        <div className="grid grid-cols-[3fr_2fr] gap-2">
          <a href={downloadUrl} download={isPhoto ? "magic-christmas-photo.jpg" : "magic-christmas-video.mp4"} className="btn btn-red !min-h-[80px] !px-3 !text-xl">
            {isPhoto ? t.downloadPhoto : t.download}
          </a>
          <ShareButton url={`${downloadUrl}?inline=1`} locale={locale} kind={isPhoto ? "photo" : "video"} />
        </div>
        <p className="text-xl font-bold">{t.emailed}</p>
        {locale === "pt-br" && (
          <a
            href={waLink(wa, waMessage(`${typeof window !== "undefined" ? window.location.origin : ""}${downloadUrl}`, isPhoto ? "photo" : "video"))}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="wa-save"
            className="btn !min-h-[72px] !bg-[#1F8F4A] !text-xl !text-white"
          >
            💬 Abrir / Salvar no WhatsApp
          </a>
        )}

        {isPhoto && upgradeAvailable && (
          <section id="upgrade" className="card space-y-3 border-pine bg-[linear-gradient(180deg,#FFFDF7,#F2F8EF)]">
            <p className="text-4xl" aria-hidden>🎬✨</p>
            <h2 className="font-heading text-2xl font-semibold text-berry">{t.upTitle}</h2>
            <p className="text-xl">{t.upText}</p>
            {locale === "pt-br" ? (
              <div className="space-y-2">
                <button type="button" onClick={() => void startUpgrade("pix")} disabled={upBusy} className="btn btn-green !min-h-[76px] !text-xl disabled:opacity-70">
                  {upBusy ? t.oneMoment : `Upgrade para vídeo no Pix — ${ptQuote("upgrade", false, "pix").label}`}
                </button>
                <p className="text-base font-bold text-pine">10% OFF no Pix · seu banco soma {ptQuote("upgrade", false, "pix").iofLabel} de IOF (total {ptQuote("upgrade", false, "pix").totalLabel})</p>
                <button type="button" onClick={() => void startUpgrade("card")} disabled={upBusy} className="btn btn-light !min-h-[64px] !text-xl disabled:opacity-70">
                  {upBusy ? t.oneMoment : `Upgrade no cartão / Apple Pay / Google Pay — ${ptQuote("upgrade", false, "card").label}`}
                </button>
              </div>
            ) : (
            <button type="button" onClick={() => void startUpgrade()} disabled={upBusy} className="btn btn-green !min-h-[76px] !text-xl disabled:opacity-70">
              {upBusy ? t.oneMoment : t.upBtn}
            </button>
            )}
            <p className="text-base font-bold text-pine">🔒 {t.trust}</p>
            {upErr && <p role="alert" className="text-lg font-bold text-berry-dark">{upErr}</p>}
          </section>
        )}
        {isPhoto && upgradedTo && (
          <section id="upgrade" className="card space-y-3">
            <h2 className="font-heading text-2xl font-semibold text-pine">{t.upDone}</h2>
            <Link href={`/processing/${upgradedTo}${q}`} className="btn btn-green">{t.upSee}</Link>
          </section>
        )}
        {bonusUrl && <BonusCard url={bonusUrl} t={t} />}
      </div>
    );
  }

  if (status === "failed" || status === "missing") {
    return (
      <div className="space-y-5 pt-4 text-center">
        <h1 className="font-heading text-3xl font-semibold text-berry">{status === "failed" ? t.failed : t.missing}</h1>
        <p className="text-xl">
          {t.help1}{support ? <> {t.at} <strong>{support}</strong></> : ""} {t.help2}
        </p>
        <Link href={localePath(locale, "/")} className="btn btn-green">{t.home}</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <ChristmasLoader mode={product === "photo" ? "photo" : "video"} names={names} locale={locale} />
      <p className="text-center text-lg">{t.keepOpen}</p>
      {bonusUrl && <BonusCard url={bonusUrl} t={t} />}
    </div>
  );
}

function BonusCard({ url, t }: { url: string; t: (typeof T)["en"] }) {
  return (
    <section className="card space-y-3 text-center">
      <p className="text-4xl" aria-hidden>🎄🎁</p>
      <h2 className="font-heading text-2xl font-semibold text-pine">{t.bonusTitle}</h2>
      <p className="text-xl">{t.bonusText}</p>
      <a href={url} className="btn btn-red !min-h-[72px] !text-xl">{t.bonusBtn}</a>
    </section>
  );
}
