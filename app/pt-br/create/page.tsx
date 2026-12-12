import type { Metadata } from "next";
import CreateForm from "@/components/CreateForm";

export const metadata: Metadata = {
  title: "Faça seu vídeo · Vídeo Mágico de Natal",
  alternates: { languages: { en: "/create", es: "/es/create", "pt-BR": "/pt-br/create" } },
};

export default function CreatePtBr() {
  return (
    <div lang="pt-BR">
      <CreateForm locale="pt-br" />
    </div>
  );
}
