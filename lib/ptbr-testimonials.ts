/**
 * PT-BR social proof slots shown on /pt-br.
 *
 * >>> HOW TO SWAP IN REAL QUOTES <<<
 * 1. Replace "quote" and "who" in a slot with a REAL customer's words (with their OK).
 * 2. Set approved: true on that slot.
 * Slots with approved: false render as clearly marked placeholders.
 * Set HIDE_UNAPPROVED = true to hide every slot that is not approved (nothing shows if none are).
 * Never invent names or quotes.
 */
export interface Testimonial {
  quote: string;
  who: string;
  approved: boolean;
}

export const HIDE_UNAPPROVED = false;

export const TESTIMONIALS: Testimonial[] = [
  { quote: "[Depoimento 1 — aguardando aprovação]", who: "[Nome — Cidade, UF]", approved: false },
  { quote: "[Depoimento 2 — aguardando aprovação]", who: "[Nome — Cidade, UF]", approved: false },
  { quote: "[Depoimento 3 — aguardando aprovação]", who: "[Nome — Cidade, UF]", approved: false },
];
