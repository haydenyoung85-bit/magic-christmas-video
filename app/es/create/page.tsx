import type { Metadata } from "next";
import CreateForm from "@/components/CreateForm";

export const metadata: Metadata = { title: "Haz tu video · Video Mágico de Navidad" };

export default function CreateEs() {
  return <CreateForm locale="es" />;
}
