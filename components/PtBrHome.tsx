import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import StickyCreateButton from "@/components/StickyCreateButton";
import FunnelTracker from "@/components/FunnelTracker";
import PixelEvent from "@/components/PixelEvent";
import PtHeroVideo from "@/components/PtHeroVideo";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import PtTrustLines from "@/components/PtTrustLines";
import HeroNames from "@/components/HeroNames";
import { ExamplesRow, StepsVisual } from "@/components/LandingBits";
import { homeData } from "@/lib/home-data";
import { fillAll, quote, type SiteConfig } from "@/lib/site-config-shared";
import { Closers, ProofLine, TierGrid, type Tier } from "@/components/Funnel";

export default function PtBrHome({ config }: { config: SiteConfig }) {
  const { t, steps, faqs, examples, hero, slider, toggles, trustLines, heroNames, testimonials, vars } = homeData(config, "pt-br");
  const F = fillAll(config.copy["pt-br"].funnel, vars);
  const create = "/pt-br/create";
  const q = (p: "video" | "photo" | "upgrade", b: boolean, pay: "pix" | "card") => quote(config, p, b, pay);
  const vid = { reg: q("video", false, "card"), pix: q("video", false, "pix"), bun: q("video", true, "card"), bunPix: q("video", true, "pix") };
  const pho = { reg: q("photo", false, "card"), pix: q("photo", false, "pix") };
  const upg = { reg: q("upgrade", false, "card"), pix: q("upgrade", false, "pix") };
  const absorb = config.prices.absorbPixIof;
  const pixSub = (x: ReturnType<typeof q>) => (x.label === pho.reg.label || x.cents === vid.reg.cents ? "Pix ou cartão" : x.label + " no Pix");
  const tiers: Tier[] = [
    ...(toggles.showPhotoEntry ? [{ id: "photo" as const, title: F.tierPhoto, price: pho.reg.label, sub: pixSub(pho.pix), desc: F.tierPhotoDesc }] : []),
    { id: "video", title: F.tierVideo, price: vid.reg.label, sub: pixSub(vid.pix), desc: F.tierVideoDesc },
    { id: "bundle", title: F.tierBundle, price: vid.bun.label, sub: pixSub(vid.bunPix), desc: F.tierBundleDesc },
  ];
  const closers = <Closers deadline={F.deadlineLine} guarantee={F.guaranteeLine} />;
  const pixLine = (x: ReturnType<typeof q>) => (absorb ? null : <span className="text-base font-semibold text-ink/70">(+ {x.iofLabel} IOF = {x.totalLabel} total)</span>);

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang="pt-br" />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: "pt-br" }} />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">{t.title}</h1>
        <p className="text-[15px] font-bold leading-snug text-pine sm:text-lg" data-testid="emotion-line">{F.emotionLine}</p>
        {toggles.showHeroNames ? <HeroNames lead={t.heroNamesLead} names={heroNames} /> : null}
        <PtHeroVideo ex={hero} caption={F.pairCaption} />
        <Link id="hero-cta" href={create} className="btn btn-red !min-h-[62px] whitespace-nowrap !px-2 !text-[22px]">{t.cta}</Link>
        <ProofLine text={F.proofLine} className="-mt-1" />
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
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">{F.tiersTitle || t.pricingTitle}</h2>
        {config.prices.pixDiscountPct > 0 ? (
          <div className="text-center"><span className="inline-block rounded-full bg-pine px-2.5 py-0.5 text-sm font-extrabold uppercase tracking-wide text-white">{t.pixBadge}</span></div>
        ) : null}

        <p className="text-center text-base font-bold text-ink/80">{t.sub}</p>
        <TierGrid tiers={tiers} badge={F.mostChosen} hrefs={{ photo: create + "?plan=photo", video: create + "?plan=video", bundle: create + "?plan=bundle" }} />
        {toggles.showPhotoEntry ? <p className="text-center text-sm font-bold text-pine">{t.photoUpgrade} ({upg.pix.label} no Pix)</p> : null}
        <p className="text-center text-base text-ink/75">{absorb ? t.iofNoteAbsorb : t.iofNote}</p>
        <Link href={create} className="btn btn-red">{t.cta}</Link>
        {closers}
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
      <ProofLine text={F.proofLine} className="-mt-3" />
      {closers}
      {toggles.showStickyCta ? <StickyCreateButton href={create} label={t.sticky} /> : null}
    </div>
  );
}
