import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import MetaPixel from "@/components/MetaPixel";
import "./globals.css";

const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: "Magic Christmas Video",
  description: "Turn any photo into a magical Christmas video.",
  alternates: { languages: { en: "/", es: "/es", "pt-BR": "/pt-br" } },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable}`}>
      <body className="font-body text-base leading-relaxed antialiased">
        <MetaPixel />
        <SiteHeader />
        <main className="mx-auto max-w-md px-4 py-5">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
