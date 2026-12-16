"use client";

import type { Ref } from "react";
import type { Locale } from "@/lib/locale";

const WHO: Record<Locale, { q: string; options: { v: string; label: string }[] }> = {
  en: { q: "Who is this film for?", options: [["mom", "Mom"], ["dad", "Dad"], ["grandma", "Grandma"], ["partner", "Partner"], ["kids", "Kids"], ["family", "Whole family"], ["pet", "Pet"]].map(([v, label]) => ({ v, label })) },
  es: { q: "¿Para quién es esta película?", options: [["mom", "Mamá"], ["dad", "Papá"], ["grandma", "Abuela"], ["partner", "Mi pareja"], ["kids", "Los niños"], ["family", "Toda la familia"], ["pet", "Mi mascota"]].map(([v, label]) => ({ v, label })) },
  "pt-br": { q: "Para quem é este filme?", options: [["mom", "Mãe"], ["dad", "Pai"], ["grandma", "Avó"], ["partner", "Meu amor"], ["kids", "As crianças"], ["family", "A família toda"], ["pet", "Meu pet"]].map(([v, label]) => ({ v, label })) },
  de: { q: "Für wen ist dieser Film?", options: [["mom", "Mama"], ["dad", "Papa"], ["grandma", "Oma"], ["partner", "Mein Schatz"], ["kids", "Die Kinder"], ["family", "Die ganze Familie"], ["pet", "Mein Haustier"]].map(([v, label]) => ({ v, label })) },
};

const COPY: Record<Locale, { name: string; namePh: string; ded: string; custom: string; presets: string[] }> = {
  en: { name: "Their name", namePh: "Emma", ded: "A dedication for the film", custom: "Or write your own", presets: ["We love you", "You make Christmas magic", "Merry Christmas from all of us"] },
  es: { name: "Su nombre", namePh: "Emma", ded: "Una dedicatoria para la película", custom: "O escribe la tuya", presets: ["Te queremos", "Eres la magia de la Navidad", "Feliz Navidad de parte de todos"] },
  "pt-br": { name: "O nome", namePh: "Emma", ded: "Uma dedicatória para o filme", custom: "Ou escreva a sua", presets: ["Amamos você", "Você é a magia do Natal", "Feliz Natal de todos nós"] },
  de: { name: "Der Name", namePh: "Emma", ded: "Eine Widmung für den Film", custom: "Oder selbst schreiben", presets: ["Wir haben dich lieb", "Du bist unsere Weihnachtsmagie", "Frohe Weihnachten von uns allen"] },
};

export function whoQuestion(locale: Locale): string {
  return WHO[locale].q;
}

export default function RecipientLock({
  locale,
  who,
  onWho,
  name,
  onName,
  message,
  onMessage,
  nameRef,
}: {
  locale: Locale;
  who: string;
  onWho: (v: string) => void;
  name: string;
  onName: (v: string) => void;
  message: string;
  onMessage: (v: string) => void;
  nameRef?: Ref<HTMLInputElement>;
}) {
  const c = COPY[locale];
  const options = WHO[locale].options;
  return (
    <div className="space-y-3" data-testid="recipient-lock">
      <h2 className="text-center font-heading text-[26px] font-semibold leading-tight text-berry">{WHO[locale].q}</h2>
      <div id="who-choice" className="grid grid-cols-2 gap-2" data-testid="quiz-options">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            data-quiz-option={o.v}
            onClick={() => onWho(o.v)}
            className={"flex min-h-[56px] items-center justify-center rounded-2xl border-[3px] px-2 text-center text-[17px] font-extrabold leading-tight shadow-sm active:scale-[0.98] " + (who === o.v ? "border-berry bg-white text-berry" : "border-pine/30 bg-paper text-pine")}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div className="space-y-1">
        <label htmlFor="recipient-name" className="block text-lg font-bold leading-tight text-pine">
          {c.name} <span className="text-berry">*</span>
        </label>
        <input
          ref={nameRef}
          id="recipient-name"
          name="recipient-name"
          type="text"
          required
          autoComplete="name"
          maxLength={40}
          value={name}
          placeholder={c.namePh}
          onChange={(e) => onName(e.target.value)}
          className="field scroll-mt-24 !min-h-[52px] !text-lg"
        />
      </div>
      <div className="space-y-1.5">
        <p className="text-[16px] font-extrabold text-pine">{c.ded}</p>
        <div className="flex flex-wrap gap-1.5">
          {c.presets.map((p) => (
            <button
              key={p}
              type="button"
              data-dedication={p}
              onClick={() => onMessage(p)}
              className={"min-h-[44px] rounded-full border-2 px-3 text-[15px] font-bold leading-tight " + (message === p ? "border-berry bg-white text-berry" : "border-pine/30 bg-paper text-pine")}
            >
              {p}
            </button>
          ))}
        </div>
        <label htmlFor="dedication-custom" className="sr-only">{c.custom}</label>
        <input
          id="dedication-custom"
          type="text"
          maxLength={120}
          value={c.presets.includes(message) ? "" : message}
          placeholder={c.custom}
          onChange={(e) => onMessage(e.target.value)}
          className="field !min-h-[48px] !text-base"
        />
      </div>
    </div>
  );
}
