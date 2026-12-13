
const ICON: Record<string, string> = {
  "Prévia grátis": "✓",
  "Pagamento seguro Stripe": "🔒",
  Pix: "◆",
  "Card · Apple Pay · Google Pay": "💳",
  "Tarjeta · Apple Pay · Google Pay": "💳",
  "Free preview": "✓",
  "Vista previa gratis": "✓",
  "Secure Stripe checkout": "🔒",
  "Pago seguro con Stripe": "🔒",
  "Ready tonight": "🎄",
  "Lista esta noche": "🎄",
  "Photo only used to make your video": "📷",
  "Tu foto solo se usa para tu video": "📷",
  "Pronto hoje à noite": "🎄",
  "Foto usada só para criar o vídeo": "📷",
  "Kostenlose Vorschau": "✓",
  "Sichere Zahlung über Stripe": "🔒",
  "Karte · Apple Pay · Google Pay": "💳",
  "Heute Abend fertig": "🎄",
  "Foto wird nur für Ihr Video verwendet": "📷",
};

/** The 5 PT-BR trust lines. */
const FALLBACK = ["✓", "🔒", "◆", "🎄", "📷", "★"];

export default function PtTrustLines({ items, className = "" }: { items: string[]; className?: string }) {
  return (
    <ul className={`flex flex-wrap justify-center gap-x-2 gap-y-1.5 text-[15px] font-bold text-pine ${className}`} aria-label="Confiança">
      {items.map((t, i) => (
        <li key={t} className="rounded-full border-2 border-pine/25 bg-white px-2.5 py-1 leading-tight">
          <span aria-hidden className="mr-1 text-berry">{ICON[t] ?? FALLBACK[i % FALLBACK.length]}</span>
          {t}
        </li>
      ))}
    </ul>
  );
}
