/** Facebook / Instagram in-app browser (Meta IAB). Its file picker silently fails with a restrictive `accept` filter. */
export const IN_APP_RE = /FBAN|FBAV|FB_IAB|Instagram/i;

export function isMetaInApp(ua?: string): boolean {
  const s = ua ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  return IN_APP_RE.test(s || "");
}

/** One-line tip shown when a photo pick fails or is cancelled inside the Meta in-app browser. */
export const IAB_TIP = {
  en: "Tip: if the gallery won't open in Facebook, tap the 3 dots ⋮ and choose 'Open in browser'.",
  es: "Consejo: si la galería no abre en Facebook, toca los 3 puntitos ⋮ y elige 'Abrir en el navegador'.",
  "pt-br": "Dica: se a galeria não abrir no Facebook, toque nos 3 pontinhos ⋮ e escolha 'Abrir no navegador'.",
  de: "Tipp: Falls sich die Galerie in Facebook nicht öffnet, tippen Sie auf die 3 Punkte ⋮ und wählen Sie „Im Browser öffnen“.",
} as const;
