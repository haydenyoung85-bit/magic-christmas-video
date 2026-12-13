import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import HeroBeforeAfter from "@/components/HeroBeforeAfter";
import StickyCreateButton from "@/components/StickyCreateButton";
import FunnelTracker from "@/components/FunnelTracker";
import PixelEvent from "@/components/PixelEvent";
import HeroNames from "@/components/HeroNames";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import { ExamplesRow, PriceCard, StepsVisual } from "@/components/LandingBits";
import { localePath, type Locale } from "@/lib/locale";
import { homeData } from "@/lib/home-data";
import type { SiteConfig } from "@/lib/site-config-shared";

export default function HomeContent({ locale, config }: { locale: Locale; config: SiteConfig }) {
  const { t, steps, faqs, examples, hero, slider, toggles, heroNames, testimonials } = homeData(config, locale);
  const create = localePath(locale, "/create");
  const shown = testimonials.filter((x) => x.approved);

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang={locale} />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: locale }} />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">{t.title}</h1>
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.sub}</p>
        {toggles.showHeroNames ? <HeroNames lead={t.heroNamesLead} names={heroNames} /> : null}
        <HeroBeforeAfter ex={hero} locale={locale} />
        <Link id="hero-cta" href={create} className="btn btn-red !min-h-[66px] !text-2xl">{t.cta}</Link>
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.price}</p>
      </section>

      <section className="space-y-2 text-center">
        <p className="text-lg text-pine">{t.trust}</p>
        <p className="text-lg font-bold text-berry">{t.guarantee}</p>
        {toggles.showUrgency ? <ChristmasUrgency locale={locale} /> : null}
      </section>

      {toggles.showSlider ? (
        <section className="space-y-3">
          <h2 className="text-center font-heading text-3xl font-semibold text-pine">{t.sliderTitle}</h2>
          <BeforeAfterSlider before={slider.before} after={slider.after} beforeLabel={t.sliderBefore} afterLabel={t.sliderAfter} hint={t.sliderHint} alt={t.sliderTitle} />
        </section>
      ) : null}

      {toggles.showCarousel ? (
        <ExamplesRow title={t.see} hint={t.swipeHint} examples={examples} locale={locale} />
      ) : null}

      <PriceCard t={t} />
      <Link href={create} className="btn btn-red">{t.cta}</Link>

      {toggles.showTestimonials && shown.length ? (
        <section className="card space-y-3">
          <h2 className="font-heading text-2xl font-semibold text-pine">{t.testimonialsTitle}</h2>
          {shown.map((x, i) => (
            <figure key={i} className="rounded-2xl bg-white p-3">
              <blockquote className="text-lg">“{x.quote}”</blockquote>
              <figcaption className="mt-1 font-bold text-berry">— {x.who}</figcaption>
            </figure>
          ))}
        </section>
      ) : null}

      {toggles.showSteps ? (
        <StepsVisual title={t.how} steps={steps} />
      ) : null}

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
