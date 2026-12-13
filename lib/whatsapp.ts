/** Normalizes a Brazilian WhatsApp number to digits with country code (55 + DDD + number), or null. */
export function normalizeWhatsapp(raw: unknown): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (!d) return null;
  d = d.replace(/^0+/, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return d;
  if (d.length === 10 || d.length === 11) return "55" + d;
  return null;
}

/** "(11) 99999-9999" style, for admin display. */
export function prettyWhatsapp(n: string): string {
  const d = n.startsWith("55") ? n.slice(2) : n;
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : n;
}

/** Warm delivery message in Brazilian Portuguese with the direct download link. */
export function waMessage(link: string, kind: "video" | "photo" = "video"): string {
  return kind === "photo"
    ? `Feliz Natal! 🎄✨ Sua Foto Mágica de Natal ficou pronta! Baixe aqui: ${link}`
    : `Feliz Natal! 🎄✨ Seu Vídeo Mágico de Natal ficou pronto! Baixe e compartilhe com a família aqui: ${link}`;
}

/** https://wa.me/<number>?text=... (no number = WhatsApp's own chat picker). No paid WhatsApp API involved. */
export function waLink(number: string | null | undefined, text: string): string {
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
}
