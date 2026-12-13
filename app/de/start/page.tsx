import type { Metadata } from "next";
import { getSiteConfig } from "@/lib/site-config";
import { money } from "@/lib/locale";
import { fill, priceVars, publicConfig } from "@/lib/site-config-shared";
import CreateForm from "@/components/CreateForm";
import StartMiniVideo from "@/components/StartMiniVideo";
import { examples } from "@/lib/examples";

export const metadata: Metadata = {
  title: "Aus Ihrem Foto wird ein magischer Weihnachtsfilm · Kostenlose Vorschau",
  description: "Foto hochladen, Namen eintragen und die kostenlose Vorschau ansehen. Das fertige HD-Video gibt es erst, wenn es Ihnen gefällt.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/de" },
};

export const revalidate = 15;

/** Meta ad landing (Germany): configurator first — photo + names + free preview above the fold. */
export default async function DeStart() {
  const c = await getSiteConfig();
  const cfg = publicConfig(c, "de");
  const F = c.copy.de.funnel;
  const v = priceVars(c, "de");
  const ex = examples[1] ?? examples[0];
  const price = money(c.prices.eur.video, "eur");
  const showAnchor = c.prices.anchorEur > c.prices.eur.video;
  const header = (
    <div className="flex items-center gap-3" data-testid="start-header">
      <StartMiniVideo video={ex.video} poster={ex.poster} photo={ex.photo} badge="▶ Film" label="Beispiel: aus einem Foto wird ein Weihnachtsvideo" />
      <div className="min-w-0 space-y-1">
        <h1 className="font-heading text-[19px] font-semibold leading-[1.12] text-berry">{fill(F.startTitle, v)}</h1>
        <p className="inline-block rounded-full bg-pine px-2.5 py-0.5 text-[15px] font-extrabold text-white" data-testid="start-price-badge">
          {showAnchor ? <span className="mr-1.5 font-bold line-through opacity-70">{money(c.prices.anchorEur, "eur")}</span> : null}
          {price}
        </p>
      </div>
    </div>
  );
  return (
    <div lang="de-DE" className="-mt-2">
      <CreateForm locale="de" config={cfg} variant="start" startHeader={header} />
    </div>
  );
}
