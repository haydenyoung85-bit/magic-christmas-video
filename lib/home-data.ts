import { examples as examplesEn, examplesEs, type Example } from "./examples";
import type { Locale } from "./locale";
import { fill, priceVars, type SiteConfig } from "./site-config-shared";

/** Everything a homepage needs from the live config, with price placeholders filled. */
export function homeData(c: SiteConfig, locale: Locale) {
  const L = c.copy[locale];
  const v = priceVars(c, locale);
  const f = (s: string) => fill(s, v);
  const base: Example[] = c.media.examples.length ? c.media.examples.map((e) => ({ title: e.title ?? "", photo: e.photo, video: e.video, poster: e.poster })) : locale === "es" ? examplesEs : examplesEn;
  const examples = base.map((e, i) => ({ ...e, title: L.exampleTitles[i] || e.title }));
  const m = c.media;
  const hero: Example = { ...examples[0], ...(m.heroVideo ? { video: m.heroVideo } : {}), ...(m.heroPoster ? { poster: m.heroPoster } : {}), ...(m.heroPhoto ? { photo: m.heroPhoto } : {}) };
  const slideSrc = examples[2] ?? examples[0];
  const slider = { before: m.sliderBefore || slideSrc.photo, after: m.sliderAfter || slideSrc.poster || slideSrc.photo };
  return {
    t: Object.fromEntries(Object.entries(L.home).map(([k, s]) => [k, f(s)])) as Record<string, string>,
    steps: L.steps.map(f),
    faqs: L.faqs.map((q) => ({ q: f(q.q), a: f(q.a) })),
    trustLines: L.trustLines.map(f),
    heroNames: L.heroNames,
    testimonials: L.testimonials,
    examples, hero, slider, toggles: c.toggles, vars: v,
  };
}
