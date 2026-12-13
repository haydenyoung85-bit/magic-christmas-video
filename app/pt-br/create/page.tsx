import { getSiteConfig } from "@/lib/site-config";
import { publicConfig } from "@/lib/site-config-shared";
import type { Metadata } from "next";
import CreateForm from "@/components/CreateForm";

export const metadata: Metadata = {
  title: "Faça seu vídeo · Vídeo Mágico de Natal",
  alternates: { languages: { en: "/create", es: "/es/create", "pt-BR": "/pt-br/create" } },
};

export const revalidate = 15;

export default async function CreatePtBr() {
  const cfg = publicConfig(await getSiteConfig(), "pt-br");
  return (
    <div lang="pt-BR">
      <CreateForm locale="pt-br" config={cfg} />
    </div>
  );
}
