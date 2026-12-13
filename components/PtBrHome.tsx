import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import StickyCreateButton from "@/components/StickyCreateButton";
import FunnelTracker from "@/components/FunnelTracker";
import PixelEvent from "@/components/PixelEvent";
import PtHeroVideo from "@/components/PtHeroVideo";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import PtTrustLines from "@/components/PtTrustLines";
import PtTestimonials from "@/components/PtTestimonials";
import HeroNames from "@/components/HeroNames";
import { ExamplesRow, StepsVisual } from "@/components/LandingBits";
import { homeData } from "@/lib/home-data";
import { quote, type SiteConfig } from "@/lib/site-config-shared";

export default function PtBrHome({ config }: { config: SiteConfig }) {
  const { t, steps, faqs, examples, hero, slider, toggles, trustLines, heroNames, testimonials } = homeData(config, "pt-br");
  const create = "/pt-br/create";
  const q = (p: "video" | "photo" | "upgrade", b: boolean, pay: "pix" | "card") => quote(config, p, b, pay);
  const vid = { reg: q("video", false, "card"), pix: q("video", false, "pix"), bun: q("video", true, "card"), bunPix: q("video", true, "pix") };
  const pho = { reg: q("photo", false, "card"), pix: q("photo", false, "pix") };
  const upg = { reg: q("upgrade", false, "card"), pix: q("upgrade", false, "pix") };
  const absorb = config.prices.absorbPixIof;
  const pixLine = (x: ReturnType<typeof q>) => (absorb ? null : <span className="text-base font-semibold text-ink/70">(+ {x.iofLabel} IOF = {x.totalLabel} total)</span>);

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang="pt-br" />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: "pt-br" }} />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">{t.title}</h1>
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.sub}</p>
        {toggles.showHeroNames ? <HeroNames lead={t.heroNamesLead} names={heroNames} /> : null}
        <PtHeroVideo ex={hero} />
        <Link id="hero-cta" href={create} className="btn btn-red !min-h-[66px] !text-2xl">{t.cta}</Link>
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.price}</p>
      </section>

      <section className="space-y-3 text-center">
        <PtTrustLines items={trustLines} />
        <p className="text-lg font-bold text-berry">{t.guarantee}</p>
        {toggles.showUrgency ? <ChristmasUrgency locale="pt-br" /> : null}
      </section>

      {toggles.showSlider ? (
        <section className="space-y-3">
          <h2 className="text-center font-heading text-3xl font-semibold text-pine">{t.sliderTitle}</h2>
          <BeforeAfterSlider before={slider.before} after={slider.after} beforeLabel={t.sliderBefore} afterLabel={t.sliderAfter} hint={t.sliderHint} alt={t.sliderTitle} />
        </section>
      ) : null}

      <section className="space-y-3" data-testid="pt-pricing">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">{t.pricingTitle}</h2>
        {config.prices.pixDiscountPct > 0 ? (
          <div className="text-center"><span className="inline-block rounded-full bg-pine px-2.5 py-0.5 text-sm font-extrabold uppercase tracking-wide text-white">{t.pixBadge}</span></div>
        ) : null}

        {toggles.showPhotoEntry ? (
          <div className="relative rounded-3xl border-4 border-berry bg-paper p-4 shadow-md">
            <span className="absolute -top-3.5 left-4 rounded-full bg-berry px-3 py-0.5 text-sm font-extrabold text-white">{t.photoTag}</span>
            <h3 className="font-heading text-2xl font-semibold text-berry">{t.photoTitle} — <span className="whitespace-nowrap">{pho.reg.label}</span></h3>
            <p className="text-xl font-bold text-pine">{pho.pix.label} no Pix {pixLine(pho.pix)}</p>
            <p className="mt-1 text-lg">{t.photoText}</p>
            <p className="mt-2 rounded-xl bg-white p-2 text-lg font-bold text-pine">{t.photoUpgrade} <span className="font-semibold text-ink/70">({upg.pix.label} no Pix)</span></p>
          </div>
        ) : null}

        <div className="rounded-3xl border-4 border-pine bg-paper p-4 shadow-md">
          <h3 className="font-heading text-2xl font-semibold text-pine">{t.videoTitle} — <span className="whitespace-nowrap">{vid.reg.label}</span></h3>
          <p className="text-xl font-bold text-pine">{vid.pix.label} no Pix {pixLine(vid.pix)}</p>
          <p className="mt-1 text-lg">{t.videoText}</p>
          <p className="mt-2 rounded-xl bg-white p-2 text-lg font-bold text-pine">{t.videoBundle} <span className="font-semibold text-ink/70">(os dois por {vid.bun.label} · {vid.bunPix.label} no Pix)</span></p>
        </div>

        <p className="text-center text-base text-ink/75">{absorb ? t.iofNoteAbsorb : t.iofNote}</p>
        <Link href={create} className="btn btn-red">{t.cta}</Link>
        <p className="text-center text-lg font-bold text-pine">{t.pricingFoot}</p>
      </section>

      {toggles.showCarousel ? (
        <ExamplesRow title={t.see} hint={t.swipeHint} examples={examples} locale="pt-br" />
      ) : null}

      {/* Testimonials are hidden on every page by Hayden's rule (t879u) — never rendered. */}
      {false && testimonials.length ? null : null}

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
