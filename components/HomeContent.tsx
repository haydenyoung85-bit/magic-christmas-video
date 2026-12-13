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

/** EN / ES landing page: same layout as /pt-br (hero video + inset photo, trust strip, slider, photo-first price cards), in USD with no Pix. */
export default function HomeContent({ locale, config }: { locale: Locale; config: SiteConfig }) {
  const { t, steps, faqs, examples, hero, slider, toggles, heroNames, testimonials, trustLines, vars } = homeData(config, locale);
  const F = fillAll(config.copy[locale].funnel, vars);
  const create = localePath(locale, "/create");
  const P = priceTable(config, locale, "card");
  const m = (c: number) => money(c, "usd");
  const tiers: Tier[] = [
    ...(toggles.showPhotoEntry ? [{ id: "photo" as const, title: F.tierPhoto, price: m(P.photo), desc: F.tierPhotoDesc }] : []),
    { id: "video", title: F.tierVideo, price: m(P.video), desc: F.tierVideoDesc },
    { id: "bundle", title: F.tierBundle, price: m(P.video + P.bundleAddOn), strike: m(P.video * 2), desc: F.tierBundleDesc },
  ];
  const closers = <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} />;

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang={locale} />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: locale }} />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">{t.title}</h1>
        <p className="text-[15px] font-bold leading-snug text-pine sm:text-lg" data-testid="emotion-line">{F.emotionLine}</p>
        {toggles.showHeroNames ? <HeroNames lead={t.heroNamesLead} names={heroNames} /> : null}
        <PtHeroVideo ex={hero} photoLabel={t.sliderBefore} filmLabel={t.sliderAfter} caption={F.pairCaption} />
        <Link id="hero-cta" href={create} className="btn btn-red !min-h-[62px] whitespace-nowrap !px-2 !text-[22px]">{t.cta}</Link>
        <ProofLine text={F.proofLine} className="-mt-1" />
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.price}</p>
      </section>

      <section className="space-y-3 text-center">
        <PtTrustLines items={trustLines} />
        <p className="text-lg font-bold text-berry">{t.guarantee}</p>
        {toggles.showUrgency ? <ChristmasUrgency locale={locale} /> : null}
      </section>

      {toggles.showSlider ? (
        <section className="space-y-3">
          <h2 className="text-center font-heading text-3xl font-semibold text-pine">{t.sliderTitle}</h2>
          <BeforeAfterSlider before={slider.before} after={slider.after} beforeLabel={t.sliderBefore} afterLabel={t.sliderAfter} hint={t.sliderHint} alt={t.sliderTitle} />
        </section>
      ) : null}

      <section className="space-y-3" data-testid="pricing">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">{F.tiersTitle || t.pricingTitle}</h2>

        <p className="text-center text-base font-bold text-ink/80">{t.sub}</p>
        <TierGrid tiers={tiers} badge={F.mostChosen} hrefs={{ photo: create + "?plan=photo", video: create + "?plan=video", bundle: create + "?plan=bundle" }} />
        {toggles.showPhotoEntry ? <p className="text-center text-sm font-bold text-pine">{t.photoUpgrade}</p> : null}
        <p className="text-center text-base text-ink/75">{t.payNote}</p>
        <Link href={create} className="btn btn-red">{t.cta}</Link>
        {closers}
        <p className="text-center text-lg font-bold text-pine">{t.pricingFoot}</p>
      </section>

      {toggles.showCarousel ? (
        <ExamplesRow title={t.see} hint={t.swipeHint} examples={examples} locale={locale} />
      ) : null}

      {/* Testimonials are hidden on every page by Hayden's rule (t879u) — never rendered. */}
      {false && testimonials.length ? null : null}

      {toggles.showSteps ? <StepsVisual title={t.how} steps={steps} /> : null}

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
