import { getSiteConfig } from "@/lib/site-config";
import { publicConfig } from "@/lib/site-config-shared";
import type { Metadata } from "next";
import CreateForm from "@/components/CreateForm";
import DeStart from "../start/page";

export const metadata: Metadata = {
  title: "Aus Ihrem Foto wird ein magischer Weihnachtsfilm · Magisches Weihnachtsvideo",
  alternates: { languages: { en: "/create", es: "/es/create", "pt-BR": "/pt-br/create", de: "/de/create" } },
};

export const revalidate = 15;

/** /de/create opens with the same above-the-fold upload layout as /de/start. Only ?bonus= keeps the classic form. */
export default async function CreateDe({ searchParams }: { searchParams?: { bonus?: string } }) {
  if (!searchParams?.bonus) return <DeStart />;
  const cfg = publicConfig(await getSiteConfig(), "de");
  return (
    <div lang="de-DE">
      <CreateForm locale="de" config={cfg} />
    </div>
  );
}
