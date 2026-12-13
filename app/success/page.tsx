"use client";

import Link from "next/link";
import { useLocale } from "@/components/useLocale";
import { localePath, tr } from "@/lib/locale";

export default function Page() {
  const L = useLocale();
  return (
    <div className="space-y-5 pt-6 text-center">
      <div className="text-6xl" aria-hidden>🎄</div>
      <h1 className="font-heading text-4xl font-semibold text-pine">{tr(L, "Thank you!", "¡Gracias!", "Obrigado!", "Vielen Dank!")}</h1>
      <p className="text-xl">{tr(L, "Your payment went through.", "Tu pago se realizó con éxito.", "Seu pagamento foi aprovado.", "Ihre Zahlung war erfolgreich.")}</p>
      <Link href={localePath(L, "/create")} className="btn btn-green">{tr(L, "Make Another Video", "Hacer otro video", "Fazer outro vídeo", "Noch ein Video erstellen")}</Link>
    </div>
  );
}
