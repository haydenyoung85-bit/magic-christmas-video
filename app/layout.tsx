import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fredoka, Nunito } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: "Magic Christmas Video",
  description: "Turn any photo into a magical Christmas video.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable}`}>
      <body className="font-body text-base leading-relaxed antialiased">
        <header className="border-b-4 border-berry bg-pine">
          <Link href="/" className="mx-auto flex min-h-[56px] max-w-md items-center gap-2 px-4 font-heading text-xl font-semibold text-white">
            <span aria-hidden>🎄</span> Magic Christmas Video
          </Link>
        </header>
        <main className="mx-auto max-w-md px-4 py-5">{children}</main>
      </body>
    </html>
  );
}
