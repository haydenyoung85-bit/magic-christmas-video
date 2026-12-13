import { PT_TRUST } from "@/lib/ptbr";

const ICON: Record<string, string> = {
  "Prévia grátis": "✓",
  "Pagamento seguro Stripe": "🔒",
  Pix: "◆",
  "Pronto hoje à noite": "🎄",
  "Foto usada só para criar o vídeo": "📷",
};

/** The 5 PT-BR trust lines. */
export default function PtTrustLines({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap justify-center gap-x-2 gap-y-1.5 text-[15px] font-bold text-pine ${className}`} aria-label="Confiança">
      {PT_TRUST.map((t) => (
        <li key={t} className="rounded-full border-2 border-pine/25 bg-white px-2.5 py-1 leading-tight">
          <span aria-hidden className="mr-1 text-berry">{ICON[t]}</span>
          {t}
        </li>
      ))}
    </ul>
  );
}
