"use client";

import { tr } from "@/lib/locale";
import Link from "next/link";
import { useLocale } from "@/components/useLocale";

export default function Page() {
  const LOC = useLocale();
  return (
    <div className="space-y-5 pt-6 text-center">
      <div className="text-6xl" aria-hidden>🎁</div>
      <h1 className="font-heading text-4xl font-semibold text-berry">{tr(LOC, "No problem", "No hay problema", "Sem problemas", "Kein Problem")}</h1>
      <p className="text-xl">{tr(LOC, "You have not been charged. You can try again whenever you like.", "No se te cobró nada. Puedes intentarlo de nuevo cuando quieras.", "Nada foi cobrado. Você pode tentar de novo quando quiser.", "Es wurde nichts abgebucht. Sie können es jederzeit erneut versuchen.")}</p>
      <Link href={tr(LOC, "/create", "/es/create", "/pt-br/create", "/de/start")} className="btn btn-red">{tr(LOC, "Try Again", "Intentar de nuevo", "Tentar de novo", "Noch einmal versuchen")}</Link>
    </div>
  );
}
