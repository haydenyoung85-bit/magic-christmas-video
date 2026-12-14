import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import MetaPixel from "@/components/MetaPixel";
import Snow from "@/components/Snow";
import { TopBar } from "@/components/SiteChrome";
import { getSiteConfig } from "@/lib/site-config";
import { fill, priceVars, themeCss } from "@/lib/site-config-shared";
import type { Locale } from "@/lib/locale";
import "./globals.css";

const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const c = await getSiteConfig();
  return {
    title: fill(c.copy.en.seo.title, priceVars(c, "en")),
    description: fill(c.copy.en.seo.description, priceVars(c, "en")),
    alternates: { languages: { en: "/", es: "/es", "pt-BR": "/pt-br", de: "/de" } },
  };
}
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await getSiteConfig();
  const custom = c.theme.customCss.replace(/<\/style/gi, "");
  const per = (f: (l: Locale) => string) => ({ en: f("en"), es: f("es"), "pt-br": f("pt-br"), de: f("de") });
  return (
    <html lang="en" className={fredoka.variable + " " + nunito.variable}>
      <head>
        <link rel="preconnect" href="https://connect.facebook.net" />
        <style id="mcv-theme" dangerouslySetInnerHTML={{ __html: themeCss(c) }} />
        {custom ? <style id="mcv-custom-css" dangerouslySetInnerHTML={{ __html: custom }} /> : null}
      </head>
      <body className="font-body text-base leading-relaxed antialiased">
        <MetaPixel pixelId={c.settings.metaPixelId} />
        {c.toggles.showSnow ? <Snow /> : null}
        <TopBar
          announcement={per((l) => fill(c.copy[l].announcement, priceVars(c, l)))}
          ticker={c.settings.tickerText}
          showAnnouncement={c.toggles.showAnnouncement}
          showTicker={c.toggles.showTicker}
        />
        <SiteHeader />
        <main className="mx-auto max-w-md px-4 py-5">{children}</main>
        <SiteFooter text={per((l) => (/oklahoma/i.test(c.copy[l].footer ?? "") ? "" : c.copy[l].footer))} />
      </body>
    </html>
  );
}
