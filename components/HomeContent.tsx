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
import { priceTable, type SiteConfig } from "@/lib/site-config-shared";

/** EN / ES landing page: same layout as /pt-br (hero video + inset photo, trust strip, slider, photo-first price cards), in USD with no Pix. */
export default function HomeContent({ locale, config }: { locale: Locale; config: SiteConfig }) {
  const { t, steps, faqs, examples, hero, slider, toggles, heroNames, testimonials, trustLines } = homeData(config, locale);
  const create = localePath(locale, "/create");
  const P = priceTable(config, locale, "card");
  const m = (c: number) => money(c, "usd");

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang={locale} />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: locale }} />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">{t.title}</h1>
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.sub}</p>
        {toggles.showHeroNames ? <HeroNames lead={t.heroNamesLead} names={heroNames} /> : null}
        <PtHeroVideo ex={hero} photoLabel={t.sliderBefore} filmLabel={t.sliderAfter} />
        <Link id="hero-cta" href={create} className="btn btn-red !min-h-[66px] !text-2xl">{t.cta}</Link>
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
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">{t.pricingTitle}</h2>

        {toggles.showPhotoEntry ? (
          <div className="relative rounded-3xl border-4 border-berry bg-paper p-4 shadow-md">
            <span className="absolute -top-3.5 left-4 rounded-full bg-berry px-3 py-0.5 text-sm font-extrabold text-white">{t.photoTag}</span>
            <h3 className="font-heading text-2xl font-semibold text-berry">{t.photoTitle} — <span className="whitespace-nowrap">{m(P.photo)}</span></h3>
            <p className="mt-1 text-lg">{t.photoText}</p>
            <p className="mt-2 rounded-xl bg-white p-2 text-lg font-bold text-pine">{t.photoUpgrade}</p>
          </div>
        ) : null}

        <div className="rounded-3xl border-4 border-pine bg-paper p-4 shadow-md">
          <h3 className="font-heading text-2xl font-semibold text-pine">{t.videoTitle} — <span className="whitespace-nowrap">{m(P.video)}</span></h3>
          <p className="mt-1 text-lg">{t.videoText}</p>
        </div>

        <div className="rounded-3xl border-4 border-gold bg-paper p-4 shadow-md" data-testid="bundle-card">
          <h3 className="font-heading text-2xl font-semibold text-pine">🎁 {t.videoBundle}</h3>
          <p className="mt-1 text-xl font-bold text-pine">{t.videoBundleTotal}</p>
        </div>

        <p className="text-center text-base text-ink/75">{t.payNote}</p>
        <Link href={create} className="btn btn-red">{t.cta}</Link>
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
      {toggles.showStickyCta ? <StickyCreateButton href={create} label={t.sticky} /> : null}
    </div>
  );
}
