"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ChristmasLoader from "@/components/ChristmasLoader";
import ShareButton from "@/components/ShareButton";
import { pixelPurchaseOnce, pixelTrack } from "@/lib/pixel";
import { currencyFor, localePath, money, qLang, toLocale, type Locale } from "@/lib/locale";
import { waLink } from "@/lib/whatsapp";
import { DELIVERY_T } from "@/lib/copy-delivery";
import { DEFAULT_CONFIG, fill, priceTable, priceVars, publicConfig, quote, type PublicConfig, type SiteConfig } from "@/lib/site-config-shared";

type Status = "awaiting_payment" | "paid" | "processing" | "ready" | "failed" | "missing";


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
  const [secondCents, setSecondCents] = useState<number | null>(null);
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
        if (data.locale === "es" || data.locale === "en" || data.locale === "pt-br" || data.locale === "de") setLocale(data.locale);
        if (data.product === "photo") setProduct("photo");
        if (Array.isArray(data.names)) setNames(data.names);
        if (data.downloadUrl) setDownloadUrl(data.downloadUrl);
        setBonusUrl(typeof data.bonusUrl === "string" ? data.bonusUrl : null);
        setWa(typeof data.whatsapp === "string" ? data.whatsapp : null);
        setSecondCents(typeof data.secondOfferCents === "number" && data.secondOfferCents > 0 ? data.secondOfferCents : null);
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

  const [pc, setPc] = useState<PublicConfig | null>(null);
  useEffect(() => {
    fetch("/api/public-config?lang=" + locale).then((r) => (r.ok ? r.json() : null)).then((j) => j && setPc(j)).catch(() => {});
  }, [locale]);
  const cfgP = pc ?? publicConfig(DEFAULT_CONFIG, locale);
  const cfgFull = { ...DEFAULT_CONFIG, prices: cfgP.prices, toggles: cfgP.toggles } as SiteConfig;
  const vars = priceVars(cfgFull, locale);
  const t = Object.fromEntries(Object.entries({ ...(DELIVERY_T[locale] as Record<string, string>), ...cfgP.copy.delivery }).map(([k, v]) => [k, fill(v, vars)])) as Record<string, string>;
  const ptQuote = (p: "video" | "photo" | "upgrade", b: boolean, pay: "pix" | "card") => quote(cfgFull, p, b, pay);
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
        pixelTrack("InitiateCheckout", { value: typeof data.value === "number" ? data.value : priceTable(cfgFull, locale).upgrade / 100, currency: currencyFor(locale).toUpperCase(), content_name: "Video upgrade", language: locale });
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
            href={waLink(wa, fill(isPhoto ? t.waMsgPhoto : t.waMsgVideo, { link: `${typeof window !== "undefined" ? window.location.origin : ""}${downloadUrl}` }))}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="wa-save"
            className="btn !min-h-[72px] !bg-[#1F8F4A] !text-xl !text-white"
          >
            {t.waSave}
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
                  {upBusy ? t.oneMoment : fill(t.upPix, { price: ptQuote("upgrade", false, "pix").label })}
                </button>
                <p className="text-base font-bold text-pine">{fill(t.upPixNote, { ...vars, iof: ptQuote("upgrade", false, "pix").iofLabel, total: ptQuote("upgrade", false, "pix").totalLabel })}</p>
                <button type="button" onClick={() => void startUpgrade("card")} disabled={upBusy} className="btn btn-light !min-h-[64px] !text-xl disabled:opacity-70">
                  {upBusy ? t.oneMoment : fill(t.upCard, { price: ptQuote("upgrade", false, "card").label })}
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
        {secondCents && <SecondCard orderId={params.orderId} cents={secondCents} />}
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
      {secondCents && <SecondCard orderId={params.orderId} cents={secondCents} />}
    </div>
  );
}

/** Post-payment add-on (PT-BR Pix): a 2nd movie for another family at exactly half of what was just paid. */
function SecondCard({ orderId, cents }: { orderId: string; cents: number }) {
  return (
    <section className="card space-y-3 border-pine text-center" data-testid="second-offer">
      <p className="text-4xl" aria-hidden>🎁🎄</p>
      <h2 className="font-heading text-2xl font-semibold text-pine">Mais um filme pela metade do preço?</h2>
      <p className="text-lg leading-snug">Faça um 2º filme para os avós, os padrinhos ou outra família <s>{money(cents * 2, "brl")}</s> → <b>{money(cents, "brl")} no Pix</b> (50% OFF, só nesta página).</p>
      <a href={"/pt-br/create?second=" + orderId} className="btn btn-green !min-h-[68px] !text-xl">Quero o 2º filme por {money(cents, "brl")}</a>
    </section>
  );
}

function BonusCard({ url, t }: { url: string; t: Record<string, string> }) {
  return (
    <section className="card space-y-3 text-center">
      <p className="text-4xl" aria-hidden>🎄🎁</p>
      <h2 className="font-heading text-2xl font-semibold text-pine">{t.bonusTitle}</h2>
      <p className="text-xl">{t.bonusText}</p>
      <a href={url} className="btn btn-red !min-h-[72px] !text-xl">{t.bonusBtn}</a>
    </section>
  );
}
