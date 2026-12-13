import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";
import { getSiteConfig } from "@/lib/site-config";
import { fill, priceVars } from "@/lib/site-config-shared";

export const revalidate = 15;

export async function generateMetadata(): Promise<Metadata> {
  const c = await getSiteConfig();
  const v = priceVars(c, "pt-br");
  return {
    title: fill(c.copy["pt-br"].seo.title, v),
    description: fill(c.copy["pt-br"].seo.description, v),
    alternates: { languages: { en: "/", es: "/es", "pt-BR": "/pt-br" } },
    openGraph: { locale: "pt_BR" },
  };
}

export default async function HomePtBr() {
  const config = await getSiteConfig();
  return (
    <div lang="pt-BR">
      <HomeContent locale="pt-br" config={config} />
    </div>
  );
}
