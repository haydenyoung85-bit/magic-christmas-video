import { getSiteConfig } from "@/lib/site-config";
import { publicConfig } from "@/lib/site-config-shared";
import type { Metadata } from "next";
import CreateForm from "@/components/CreateForm";

export const metadata: Metadata = { title: "Haz tu video · Video Mágico de Navidad" };

export const revalidate = 15;

export default async function CreateEs() {
  const cfg = publicConfig(await getSiteConfig(), "es");
  return <CreateForm locale="es" config={cfg} />;
}
