import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";
import { getSiteConfig } from "@/lib/site-config";
import { fill, priceVars } from "@/lib/site-config-shared";

export const revalidate = 15;

export async function generateMetadata(): Promise<Metadata> {
  const c = await getSiteConfig();
  const v = priceVars(c, "en");
  return { title: fill(c.copy["en"].seo.title, v), description: fill(c.copy["en"].seo.description, v) };
}

export default async function Home() {
  return <HomeContent locale="en" config={await getSiteConfig()} />;
}
