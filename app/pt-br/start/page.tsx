import type { Metadata } from "next";
import { getSiteConfig } from "@/lib/site-config";
import { money } from "@/lib/locale";
import { publicConfig } from "@/lib/site-config-shared";
import CreateForm from "@/components/CreateForm";
import StartMiniVideo from "@/components/StartMiniVideo";
import { examples } from "@/lib/examples";

export const metadata: Metadata = {
  title: "Transforme sua foto em um filme mágico de Natal · Prévia grátis",
  description: "Envie uma foto, escreva os nomes e veja a prévia grátis. Vídeo completo no Pix.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/pt-br" },
};

export const revalidate = 15;

/** Meta ad landing (Brazil): configurator first — photo + names + free preview above the fold. */
export default async function PtBrStart() {
  const c = await getSiteConfig();
  const cfg = publicConfig(c, "pt-br");
  const ex = examples[1] ?? examples[0];
  const price = money(c.prices.startPixBrl, "brl");
  const header = (
    <div className="flex items-center gap-3" data-testid="start-header">
      <StartMiniVideo video={ex.video} poster={ex.poster} photo={ex.photo} />
      <div className="min-w-0 space-y-1">
        <h1 className="font-heading text-[19px] font-semibold leading-[1.12] text-berry">Transforme uma foto da sua família em um filme mágico de Natal — pronto em 60 segundos 🎄</h1>
        <p className="inline-block rounded-full bg-pine px-2.5 py-0.5 text-[15px] font-extrabold text-white" data-testid="start-pix-badge">{price} no Pix</p>
      </div>
    </div>
  );
  return (
    <div lang="pt-BR" className="-mt-2">
      <CreateForm locale="pt-br" config={cfg} variant="start" startHeader={header} />
    </div>
  );
}
