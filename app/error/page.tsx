"use client";

import Link from "next/link";
import { useLocale } from "@/components/useLocale";
import { localePath, tr } from "@/lib/locale";

export default function Page() {
  const L = useLocale();
  return (
    <div className="space-y-5 pt-6 text-center">
      <div className="text-6xl" aria-hidden>😟</div>
      <h1 className="font-heading text-4xl font-semibold text-berry">{tr(L, "Something went wrong", "Algo salió mal", "Algo deu errado", "Etwas ist schiefgelaufen")}</h1>
      <p className="text-xl">{tr(L, "Please try again. If it keeps happening, email us and we will help.", "Inténtalo de nuevo. Si sigue pasando, escríbenos y te ayudamos.", "Tente de novo. Se continuar acontecendo, mande um e-mail para nós e a gente ajuda.", "Bitte versuchen Sie es noch einmal. Wenn das Problem bleibt, schreiben Sie uns eine E-Mail – wir helfen Ihnen gern.")}</p>
      <Link href={localePath(L, "/")} className="btn btn-red">{tr(L, "Back to Home", "Volver al inicio", "Voltar ao início", "Zurück zur Startseite")}</Link>
    </div>
  );
}
