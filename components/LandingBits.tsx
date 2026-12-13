import ExampleCard from "@/components/ExampleCard";
import type { Example } from "@/lib/examples";
import type { Locale } from "@/lib/locale";

const ICONS = ["📸", "✍️", "👀", "🎁", "✨", "🎄"];

/** 3–4 step visual, icon tiles in a row (mobile-friendly). */
export function StepsVisual({ title, steps }: { title: string; steps: string[] }) {
  return (
    <section className="space-y-3" data-testid="steps">
      <h2 className="text-center font-heading text-3xl font-semibold text-pine">{title}</h2>
      <ol className="grid grid-cols-2 gap-2">
        {steps.map((s, i) => (
          <li key={s} className="relative rounded-2xl border-2 border-gold/60 bg-paper p-3 pt-4 text-center shadow-sm">
            <span className="absolute -top-3 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full bg-berry text-sm font-extrabold text-white">{i + 1}</span>
            <span aria-hidden className="block text-3xl">{ICONS[i % ICONS.length]}</span>
            <span className="mt-1 block text-base font-bold leading-snug">{s}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Swipeable examples (horizontal scroll-snap). */
export function ExamplesRow({ title, hint, examples, locale }: { title: string; hint: string; examples: Example[]; locale: Locale }) {
  return (
    <section className="space-y-2" data-testid="examples">
      <h2 className="text-center font-heading text-3xl font-semibold text-pine">{title}</h2>
      <p className="text-center text-sm font-bold text-ink/60">{hint}</p>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
        {examples.map((ex) => (
          <div key={ex.video} className="w-[86%] shrink-0 snap-center">
            <ExampleCard ex={ex} locale={locale} />
          </div>
        ))}
      </div>
    </section>
  );
}

/** EN/ES price card. */
export function PriceCard({ t }: { t: Record<string, string> }) {
  return (
    <section className="rounded-3xl border-4 border-berry bg-paper p-4 text-center shadow-md" data-testid="price-card">
      <h2 className="font-heading text-2xl font-semibold text-berry">{t.priceCardTitle}</h2>
      <p className="font-heading text-4xl font-semibold text-pine">{t.priceCardVideo}</p>
      <p className="text-lg">{t.priceCardText}</p>
      <p className="mt-1 text-base font-bold text-ink/70">{t.priceCardPhoto}</p>
    </section>
  );
}
