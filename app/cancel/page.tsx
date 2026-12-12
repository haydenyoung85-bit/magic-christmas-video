"use client";

import Link from "next/link";
import { useLocale } from "@/components/useLocale";

export default function Page() {
  const es = useLocale() === "es";
  return (
    <div className="space-y-5 pt-6 text-center">
      <div className="text-6xl" aria-hidden>🎁</div>
      <h1 className="font-heading text-4xl font-semibold text-berry">{es ? "No hay problema" : "No problem"}</h1>
      <p className="text-xl">{es ? "No se te cobró nada. Puedes intentarlo de nuevo cuando quieras." : "You have not been charged. You can try again whenever you like."}</p>
      <Link href={es ? "/es/create" : "/create"} className="btn btn-red">{es ? "Intentar de nuevo" : "Try Again"}</Link>
    </div>
  );
}
