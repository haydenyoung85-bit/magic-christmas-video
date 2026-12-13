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
import { localePath, money, type Locale } from "@/lib/locale";
import { homeData } from "@/lib/home-data";
import { fillAll, priceTable, type SiteConfig } from "@/lib/site-config-shared";
import { Closers, ProofLine, TierGrid, type Tier } from "@/components/Funnel";

/**
 * EN / ES landing page, ordered emotion -> proof -> example -> steps -> dedication -> price.
 * Original copy only; no testimonials, no activity ticker, no crossed-out bundle anchor.
 */
export default function HomeContent({ locale, config }: { locale: Locale; config: SiteConfig }) {
  const { t, steps, faqs, examples, hero, slider, toggles, heroNames, testimonials, trustLines, vars } = homeData(config, locale);
  const F = fillAll(config.copy[locale].funnel, vars);
  const create = localePath(locale, "/create");
  const P = priceTable(config, locale, "card");
  const m = (c: number) => money(c, "usd");
  const tiers: Tier[] = [
    ...(toggles.showPhotoEntry ? [{ id: "photo" as const, title: F.tierPhoto, price: m(P.photo), desc: F.tierPhotoDesc }] : []),
    { id: "video", title: F.tierVideo, price: m(P.video), desc: F.tierVideoDesc },
    // No strike-through: the bundle is sold on "2nd video half price", not a crossed-out anchor.
    { id: "bundle", title: F.tierBundle, price: m(P.video + P.bundleAddOn), desc: F.tierBundleDesc },
  ];
  const closers = <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} />;
  const en = locale === "en";
  const funnelSteps = en
    ? ["Tell us who it's for.", "Add your photo.", "See your free poster first.", "Your film arrives by email."]
    : ["Dinos para quién es.", "Agrega tu foto.", "Mira tu póster gratis primero.", "Tu película llega por correo."];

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
        </section>
      ) : null}

      {/* 3. Example films */}
      {toggles.showCarousel ? (
        <ExamplesRow title={t.see} hint={t.swipeHint} examples={examples} locale={locale} />
      ) : null}

      {/* Testimonials are hidden on every page by Hayden's rule (t879u) — never rendered. */}
      {false && testimonials.length ? null : null}

      {/* 4. How it works, in four short steps */}
      {toggles.showSteps ? <StepsVisual title={t.how} steps={funnelSteps.length ? funnelSteps : steps} /> : null}

      {/* 5. Dedication: it ends with your words to them */}
      <section className="space-y-3 text-center" data-testid="dedication">
        <h2 className="font-heading text-3xl font-semibold text-pine">
          {en ? "It ends with your words to them" : "Termina con tus palabras para ellos"}
        </h2>
        <div className="mx-auto max-w-sm rounded-3xl border-4 border-gold bg-paper p-4 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hero.poster || slider.after}
            alt={en ? "Example Christmas movie poster" : "Ejemplo de póster de película de Navidad"}
            className="mx-auto max-h-[38vh] w-auto rounded-2xl object-contain"
            loading="lazy"
          />
          <p className="mt-3 font-heading text-xl font-semibold leading-snug text-berry">
            {en ? "“Merry Christmas, Mom. We love you.”" : "«Feliz Navidad, mamá. Te queremos.»"}
          </p>
          <p className="mt-1 text-base font-bold leading-snug text-ink/75">
            {en
              ? "Add a short message and it becomes the ending of their film — the part they will replay."
              : "Agrega un mensaje corto y se convierte en el final de su película, la parte que van a repetir."}
          </p>
        </div>
        <Link href={create} className="btn btn-red">{t.cta}</Link>
        <p className="text-base font-bold text-pine">
          {en ? "Free preview first. No card needed to see it." : "Vista previa gratis primero. Sin tarjeta para verla."}
        </p>
      </section>

      {/* 6. Price, after the proof */}
      <section className="space-y-3" data-testid="pricing">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">{F.tiersTitle || t.pricingTitle}</h2>
        <p className="text-center text-base font-bold text-ink/80">{t.sub}</p>
        <TierGrid tiers={tiers} badge={F.mostChosen} hrefs={{ photo: create + "?plan=photo", video: create + "?plan=video", bundle: create + "?plan=bundle" }} />
        {toggles.showPhotoEntry ? <p className="text-center text-sm font-bold text-pine">{t.photoUpgrade}</p> : null}
        <p className="text-center text-base text-ink/75">
          {en ? "One payment. No subscription." : "Un solo pago. Sin suscripción."} {t.payNote}
        </p>
        <Link href={create} className="btn btn-red">{t.cta}</Link>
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
