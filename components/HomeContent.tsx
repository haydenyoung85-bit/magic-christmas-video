import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import StickyCreateButton from "@/components/StickyCreateButton";
import FunnelTracker from "@/components/FunnelTracker";
import PixelEvent from "@/components/PixelEvent";
import HeroNames from "@/components/HeroNames";
import PtHeroVideo from "@/components/PtHeroVideo";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import PtTrustLines from "@/components/PtTrustLines";
import { ExamplesRow, StepsVisual } from "@/components/LandingBits";
import { currencyFor, localePath, money, type Locale } from "@/lib/locale";
import { homeData } from "@/lib/home-data";
import { fillAll, priceTable, quote, type SiteConfig } from "@/lib/site-config-shared";
import { Closers, ProofLine, TierGrid, type Tier } from "@/components/Funnel";

/**
 * Landing page for every language, same order: emotion -> proof -> example -> steps -> dedication -> price.
 * Original localized copy only; no testimonials, no activity ticker, no crossed-out anchors.
 * PT-BR tiers keep Pix/card pricing; DE tiers are EUR. Prices come from live config.
 */
export default function HomeContent({ locale, config }: { locale: Locale; config: SiteConfig }) {
  const { t, steps, faqs, examples, hero, slider, toggles, heroNames, testimonials, trustLines, vars } = homeData(config, locale);
  const F = fillAll(config.copy[locale].funnel, vars);
  const create = localePath(locale, "/create");
  const P = priceTable(config, locale, "card");
  const m = (c: number) => money(c, currencyFor(locale));
  const isPt = locale === "pt-br";
  // PT-BR: Pix/card quotes exactly as before. Other languages: card price table in their currency.
  const q = (prod: "video" | "photo" | "upgrade", b: boolean, pay: "pix" | "card") => quote(config, prod, b, pay);
  const ptVid = { reg: q("video", false, "card"), pix: q("video", false, "pix"), bun: q("video", true, "card"), bunPix: q("video", true, "pix") };
  const ptPho = { reg: q("photo", false, "card"), pix: q("photo", false, "pix") };
  const ptUpg = { pix: q("upgrade", false, "pix") };
  const pixSub = (x: ReturnType<typeof q>) => (x.label === ptPho.reg.label || x.cents === ptVid.reg.cents ? "Pix ou cartão" : x.label + " no Pix");
  const tiers: Tier[] = isPt
    ? [
        ...(toggles.showPhotoEntry ? [{ id: "photo" as const, title: F.tierPhoto, price: ptPho.reg.label, sub: pixSub(ptPho.pix), desc: F.tierPhotoDesc }] : []),
        { id: "video", title: F.tierVideo, price: ptVid.reg.label, sub: pixSub(ptVid.pix), desc: F.tierVideoDesc },
        // No strike-through: the bundle is sold on "2nd video half price", not a crossed-out anchor.
        { id: "bundle", title: F.tierBundle, price: ptVid.bun.label, sub: pixSub(ptVid.bunPix), desc: F.tierBundleDesc },
      ]
    : [
        ...(toggles.showPhotoEntry ? [{ id: "photo" as const, title: F.tierPhoto, price: m(P.photo), desc: F.tierPhotoDesc }] : []),
        { id: "video", title: F.tierVideo, price: m(P.video), desc: F.tierVideoDesc },
        { id: "bundle", title: F.tierBundle, price: m(P.video + P.bundleAddOn), desc: F.tierBundleDesc },
      ];
  const closers = <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} />;
  const L = {
    en: {
      steps: ["Tell us who it's for.", "Add your photo.", "See your free poster first.", "Your film arrives by email."],
      dedTitle: "It ends with your words to them", dedAlt: "Example Christmas movie poster",
      dedQuote: "“Merry Christmas, Mom. We love you.”",
      dedSub: "Add a short message and it becomes the ending of their film — the part they will replay.",
      freeFirst: "Free preview first. No card needed to see it.", onePay: "One payment. No subscription.",
      payNote: "💳 Pay securely with Card, Apple Pay or Google Pay",
      reaction: "You are not buying a video. You are buying the look on their face when they see themselves in it — happy tears included.",
      baCaption: "A real family photo on the left. Their Christmas movie on the right. Yours starts the same way — with one photo.",
    },
    es: {
      steps: ["Dinos para quién es.", "Agrega tu foto.", "Mira tu póster gratis primero.", "Tu película llega por correo."],
      dedTitle: "Termina con tus palabras para ellos", dedAlt: "Ejemplo de póster de película de Navidad",
      dedQuote: "«Feliz Navidad, mamá. Te queremos.»",
      dedSub: "Agrega un mensaje corto y se convierte en el final de su película, la parte que van a repetir.",
      freeFirst: "Vista previa gratis primero. Sin tarjeta para verla.", onePay: "Un solo pago. Sin suscripción.",
      payNote: "💳 Pago seguro con tarjeta, Apple Pay o Google Pay",
      reaction: "No compras un video. Compras la cara que pondrán al verse en él — lágrimas de alegría incluidas.",
      baCaption: "Una foto familiar real a la izquierda. Su película de Navidad a la derecha. La tuya empieza igual: con una foto.",
    },
    "pt-br": {
      steps: ["Conte para quem é.", "Envie sua foto.", "Veja seu pôster grátis primeiro.", "Seu filme chega por e-mail."],
      dedTitle: "Termina com as suas palavras para eles", dedAlt: "Exemplo de pôster de filme de Natal",
      dedQuote: "“Feliz Natal, mãe. Nós te amamos.”",
      dedSub: "Adicione uma mensagem curta e ela vira o final do filme deles — a parte que eles vão rever.",
      freeFirst: "Prévia grátis primeiro. Sem cartão para ver.", onePay: "Um pagamento só. Sem assinatura.",
      payNote: "💳 Pague com segurança no Pix, cartão, Apple Pay ou Google Pay",
      reaction: "Você não está comprando um vídeo. Está comprando a reação deles ao se verem nele — lágrimas de alegria incluídas.",
      baCaption: "Uma foto de família de verdade à esquerda. O filme de Natal deles à direita. O seu começa igual: com uma foto.",
    },
    de: {
      steps: ["Sagen Sie uns, für wen er ist.", "Fügen Sie Ihr Foto hinzu.", "Sehen Sie zuerst Ihr kostenloses Poster.", "Ihr Film kommt per E-Mail."],
      dedTitle: "Er endet mit Ihren Worten an sie", dedAlt: "Beispiel für ein Weihnachtsfilm-Poster",
      dedQuote: "„Frohe Weihnachten, Mama. Wir lieben dich.“",
      dedSub: "Fügen Sie eine kurze Nachricht hinzu – sie wird zum Ende ihres Films, dem Teil, den sie immer wieder ansehen werden.",
      freeFirst: "Erst die kostenlose Vorschau. Keine Karte nötig, um sie zu sehen.", onePay: "Einmal zahlen. Kein Abonnement.",
      payNote: "💳 Sicher bezahlen mit Karte, Apple Pay oder Google Pay",
      reaction: "Sie kaufen kein Video. Sie kaufen den Blick in ihrem Gesicht, wenn sie sich darin sehen – Freudentränen inklusive.",
      baCaption: "Links ein echtes Familienfoto. Rechts ihr Weihnachtsfilm. Ihrer beginnt genauso – mit einem Foto.",
    },
  }[locale];

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang={locale} />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: locale }} />

      {/* 1. Emotion hero + free-preview promise + deadline */}
      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">{t.title}</h1>
        <p className="text-[15px] font-bold leading-snug text-pine sm:text-lg" data-testid="emotion-line">{F.emotionLine}</p>
        {toggles.showHeroNames ? <HeroNames lead={t.heroNamesLead} names={heroNames} /> : null}
        <PtHeroVideo ex={hero} photoLabel={t.sliderBefore} filmLabel={t.sliderAfter} caption={F.pairCaption} />
        <Link id="hero-cta" href={create} className="btn btn-red !min-h-[62px] whitespace-nowrap !px-2 !text-[22px]">{t.cta}</Link>
        <ProofLine text={F.proofLine} className="-mt-1" />
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.price}</p>
        {closers}
      </section>

      {/* 2. Transformation proof: your photo becomes the movie */}
      {toggles.showSlider ? (
        <section className="space-y-3">
          <h2 className="text-center font-heading text-3xl font-semibold text-pine">{t.sliderTitle}</h2>
          <BeforeAfterSlider before={slider.before} after={slider.after} beforeLabel={t.sliderBefore} afterLabel={t.sliderAfter} hint={t.sliderHint} alt={t.sliderTitle} />
          <p className="text-center text-[15px] font-bold leading-snug text-ink/80" data-testid="ba-caption">{L.baCaption}</p>
        </section>
      ) : null}

      {/* 3. Example films */}
      {toggles.showCarousel ? (
        <ExamplesRow title={t.see} hint={t.swipeHint} examples={examples} locale={locale} />
      ) : null}

      {/* Testimonials are hidden on every page by Hayden's rule (t879u) — never rendered. */}
      {false && testimonials.length ? null : null}

      {/* 4. How it works, in four short steps */}
      {toggles.showSteps ? <StepsVisual title={t.how} steps={L.steps.length ? L.steps : steps} /> : null}

      {/* 5. Dedication: it ends with your words to them */}
      <section className="space-y-3 text-center" data-testid="dedication">
        <h2 className="font-heading text-3xl font-semibold text-pine">{L.dedTitle}</h2>
        <div className="mx-auto max-w-sm rounded-3xl border-4 border-gold bg-paper p-4 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hero.poster || slider.after}
            alt={L.dedAlt}
            className="mx-auto max-h-[38vh] w-auto rounded-2xl object-contain"
            loading="lazy"
          />
          <p className="mt-3 font-heading text-xl font-semibold leading-snug text-berry">
            {L.dedQuote}
          </p>
          <p className="mt-1 text-base font-bold leading-snug text-ink/75">
            {L.dedSub}
          </p>
        </div>
        <p className="mx-auto max-w-md text-[16px] font-bold leading-snug text-berry" data-testid="reaction-line">{L.reaction}</p>
        <Link href={create} className="btn btn-red">{t.cta}</Link>
        <ProofLine text={F.proofLine} className="-mt-1" />
        <p className="text-base font-bold text-pine">
          {L.freeFirst}
        </p>
      </section>

      {/* 6. Price, after the proof */}
      <section className="space-y-3" data-testid="pricing">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">{F.tiersTitle || t.pricingTitle}</h2>
        {isPt && config.prices.pixDiscountPct > 0 ? (
          <div className="text-center"><span className="inline-block rounded-full bg-pine px-2.5 py-0.5 text-sm font-extrabold uppercase tracking-wide text-white">{t.pixBadge}</span></div>
        ) : null}
        <p className="text-center text-base font-bold text-ink/80">{t.sub}</p>
        <TierGrid tiers={tiers} badge={F.mostChosen} hrefs={{ photo: create + "?plan=photo", video: create + "?plan=video", bundle: create + "?plan=bundle" }} />
        {toggles.showPhotoEntry ? <p className="text-center text-sm font-bold text-pine">{t.photoUpgrade}{isPt ? " (" + ptUpg.pix.label + " no Pix)" : ""}</p> : null}
        {isPt ? <p className="text-center text-base text-ink/75">{config.prices.absorbPixIof ? t.iofNoteAbsorb : t.iofNote}</p> : null}
        <p className="text-center text-base text-ink/75">
          {L.onePay} {t.payNote || L.payNote}
        </p>
        <Link href={create} className="btn btn-red">{t.cta}</Link>
        <ProofLine text={F.proofLine} className="-mt-1" />
        {closers}
        <p className="text-center text-lg font-bold text-pine">{t.pricingFoot}</p>
      </section>

      <section className="space-y-3 text-center">
        <PtTrustLines items={trustLines} />
        <p className="text-lg font-bold text-berry">{t.guarantee}</p>
        {toggles.showUrgency ? <ChristmasUrgency locale={locale} /> : null}
      </section>

      {toggles.showFaq ? (
        <section className="card space-y-4">
          <h2 className="font-heading text-2xl font-semibold text-pine">{t.qa}</h2>
          <dl className="space-y-4">
            {faqs.map((f) => (
              <div key={f.q} className="space-y-1">
                <dt className="text-xl font-bold text-berry">{f.q}</dt>
                <dd className="text-xl">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <Link id="final-cta" href={create} className="btn btn-red">{t.cta}</Link>
      <ProofLine text={F.proofLine} className="-mt-3" />
      {closers}
      {toggles.showStickyCta ? <StickyCreateButton href={create} label={t.sticky} /> : null}
    </div>
  );
}
