import { getSiteConfig } from "@/lib/site-config";
import { publicConfig } from "@/lib/site-config-shared";
import type { Metadata } from "next";
import CreateForm from "@/components/CreateForm";
import PtBrStart from "../start/page";

export const metadata: Metadata = {
  title: "Transforme sua foto em um filme mágico de Natal · Vídeo Mágico de Natal",
  alternates: { languages: { en: "/create", es: "/es/create", "pt-BR": "/pt-br/create" } },
};

export const revalidate = 15;

/**
 * /pt-br/create now opens with the same fast, above-the-fold upload layout as /pt-br/start (one big photo button, sample, proof, price).
 * Only the second-video redemption link (?bonus=...) keeps the classic form.
 */
export default async function CreatePtBr({ searchParams }: { searchParams?: { bonus?: string } }) {
  if (!searchParams?.bonus) return <PtBrStart />;
  const cfg = publicConfig(await getSiteConfig(), "pt-br");
  return (
    <div lang="pt-BR">
      <CreateForm locale="pt-br" config={cfg} />
    </div>
  );
}
