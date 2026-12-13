import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";
import { getSiteConfig } from "@/lib/site-config";
import { fill, priceVars } from "@/lib/site-config-shared";

export const revalidate = 15;

export async function generateMetadata(): Promise<Metadata> {
  const c = await getSiteConfig();
  const v = priceVars(c, "de");
  return {
    title: fill(c.copy["de"].seo.title, v),
    description: fill(c.copy["de"].seo.description, v),
    alternates: { languages: { en: "/", es: "/es", "pt-BR": "/pt-br", de: "/de" } },
    openGraph: { locale: "de_DE" },
  };
}

/** German home: same structure as every other language. /de/start stays the ad landing. */
export default async function HomeDe() {
  const config = await getSiteConfig();
  return (
    <div lang="de-DE">
      <HomeContent locale="de" config={config} />
    </div>
  );
}
