import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";

export const metadata: Metadata = {
  title: "Video Mágico de Navidad — Video de Navidad con tu foto",
  description: "Convierte cualquier foto en un video mágico de Navidad. Oferta de Navidad: $9.49 pago único.",
};

export default function HomeEs() {
  return <HomeContent locale="es" />;
}
