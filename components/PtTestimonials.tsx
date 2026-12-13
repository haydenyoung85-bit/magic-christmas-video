import { HIDE_UNAPPROVED, TESTIMONIALS } from "@/lib/ptbr-testimonials";

/** Social proof. Edit the slots in lib/ptbr-testimonials.ts (real quotes only). */
export default function PtTestimonials() {
  const items = TESTIMONIALS.filter((t) => t.approved || !HIDE_UNAPPROVED);
  if (items.length === 0) return null;
  return (
    <section className="space-y-3" data-testid="pt-testimonials">
      <h2 className="text-center font-heading text-3xl font-semibold text-pine">Quem já fez, amou</h2>
      <div className="space-y-3">
        {items.map((t, i) => (
          <figure
            key={i}
            className={`rounded-2xl p-4 ${t.approved ? "border-2 border-gold bg-paper" : "border-2 border-dashed border-pine/40 bg-white/70"}`}
          >
            <div aria-hidden className="text-xl tracking-wider text-gold">★★★★★</div>
            <blockquote className={`mt-1 text-xl leading-snug ${t.approved ? "" : "italic text-ink/60"}`}>{t.approved ? `“${t.quote}”` : t.quote}</blockquote>
            <figcaption className={`mt-2 text-base font-bold ${t.approved ? "text-pine" : "text-ink/50"}`}>{t.who}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
