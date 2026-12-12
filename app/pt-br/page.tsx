import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";

export const metadata: Metadata = {
  title: "Vídeo Mágico de Natal — Seu filme de Natal com a sua foto",
  description: "Transforme sua foto no seu próprio filme de Natal. Veja a prévia grátis primeiro.",
  alternates: { languages: { en: "/", es: "/es", "pt-BR": "/pt-br" } },
  openGraph: { locale: "pt_BR" },
};

export default function HomePtBr() {
  return (
    <div lang="pt-BR">
      <HomeContent locale="pt-br" />
    </div>
  );
}
