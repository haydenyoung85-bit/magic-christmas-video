// Live site config: types, defaults and pure helpers. Safe to import from client AND server code.
// Stored in Upstash Redis under "mcv:config" and deep-merged over these defaults, so missing keys always fall back.
import { CREATE_T } from "./copy-create";
import { DELIVERY_T } from "./copy-delivery";
import { HOME_T } from "./copy-home";
import { money, type Locale } from "./locale";

export interface Faq { q: string; a: string }
export interface Testimonial { quote: string; who: string; approved: boolean }
export interface ExampleMedia { title?: string; photo: string; video: string; poster?: string }

export interface LangCopy {
  seo: { title: string; description: string };
  announcement: string;
  footer: string;
  home: Record<string, string>;
  heroNames: string[];
  exampleTitles: string[];
  steps: string[];
  faqs: Faq[];
  trustLines: string[];
  testimonials: Testimonial[];
  create: Record<string, string>;
  delivery: Record<string, string>;
  email: { abandonedSubject: string; abandonedHeading: string; abandonedBody: string; abandonedButton: string };
  /** Conversion funnel copy (proof line, closers, head-start bar, ownership, 3 tiers, half-price add-on). */
  funnel: Record<string, string>;
}

export interface SiteConfig {
  version: number;
  prices: {
    /** EN (US) USD cents. */
    usd: { video: number; photo: number; upgrade: number; bundleAddOn: number };
    /** ES USD cents (split from EN 2026-12-14 so the US price cut doesn't move ES). */
    usdEs: { video: number; photo: number; upgrade: number; bundleAddOn: number };
    brl: { video: number; photo: number; upgrade: number; bundleAddOn: number };
    /** /de (Germany): EUR cents. */
    eur: { video: number; photo: number; upgrade: number; bundleAddOn: number };
    /** /de crossed-out "regular" video price, display only (never charged). */
    anchorEur: number;
    pixDiscountPct: number;
    absorbPixIof: boolean;
    /** /pt-br/start ad offer: full video price on Pix, in centavos (4990 = R$ 49,90). */
    startPixBrl: number;
  };
  toggles: {
    showSnow: boolean; showAnnouncement: boolean; showTestimonials: boolean; showTicker: boolean;
    showPhotoEntry: boolean; showWhatsAppField: boolean; showSlider: boolean; showCarousel: boolean;
    showSteps: boolean; showFaq: boolean; showStickyCta: boolean; showHeroNames: boolean; showUrgency: boolean;
  };
  settings: { metaPixelId: string; previewLimitPer24h: number; watermarkText: string; abandonedDelayMinutes: number; tickerText: string; supportWhatsapp: string; pixRecoveryMinutes: number };
  theme: { pine: string; berry: string; gold: string; cream: string; ink: string; customCss: string };
  media: { heroVideo: string; heroPoster: string; heroPhoto: string; sliderBefore: string; sliderAfter: string; examples: ExampleMedia[] };
  copy: Record<Locale, LangCopy>;
}

const strings = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "string")) as Record<string, string>;
const homeStrings = (l: "en" | "es") => { const h = HOME_T[l]; return { ...strings(h), fromA: h.from[0], fromB: h.from[1] }; };

const PT_HOME: Record<string, string> = {
  title: "Transforme sua foto no seu próprio filme de Natal",
  sub: "Para casais, famílias, avós — e pets. Escolha uma foto, escreva os nomes e veja a prévia grátis primeiro.",
  cta: "Ver minha prévia grátis",
  price: "Prévia grátis primeiro — pague só se amar · Pronto hoje à noite",
  guarantee: "Amou ou seu dinheiro de volta.",
  heroNamesLead: "Feito para:",
  swipeHint: "Arraste para ver mais →",
  sliderTitle: "Veja a mágica acontecer",
  sliderBefore: "Sua foto",
  sliderAfter: "Seu filme",
  sliderHint: "Arraste para ver antes e depois ↔",
  heroLabel: "Seu filme",
  heroPhotoLabel: "Sua foto",
  pricingTitle: "Escolha como começar",
  pixBadge: "Pix sem IOF",
  photoTag: "Comece por aqui",
  photoTitle: "📸 Foto Mágica",
  photoText: "Sua foto vira um cartão de Natal de desenho animado, sem marca d’água. O jeito mais fácil de começar.",
  photoUpgrade: "Gostou? Faça o upgrade para vídeo por +{upgrade}",
  videoTitle: "🎬 Vídeo Completo",
  videoText: "Vídeo animado com música e neve caindo, entregue no seu e-mail (e no WhatsApp, se quiser).",
  videoBundle: "+ 2º vídeo por +{secondVideo}",
  iofNote: "No Pix você paga o mesmo preço do cartão. Cartão, Apple Pay e Google Pay também funcionam.",
  iofNoteAbsorb: "No Pix o IOF já está incluído: você paga exatamente o preço mostrado. Cartão, Apple Pay e Google Pay também funcionam.",
  pricingFoot: "Prévia grátis primeiro — pague só se amar.",
  payNote: "💳 Pague com segurança no Pix, cartão, Apple Pay ou Google Pay",
  see: "Veja o que você recebe",
  testimonialsTitle: "O que as famílias estão dizendo",
  how: "Como funciona",
  qa: "Perguntas frequentes",
  sticky: "Ver minha prévia grátis",
};
const EN_EXTRA = { pricingTitle: "Pick how to start", photoTag: "Start here", photoTitle: "📸 Magic Photo", photoText: "Your photo becomes a storybook Christmas card with no watermark. The easiest way to start.", photoUpgrade: "Love it? Upgrade to the video for +{upgrade}", videoTitle: "🎬 Full Video", videoText: "Animated video with music and falling snow, delivered to your email in minutes.", videoBundle: "2-Video Bundle: add a 2nd video for +{secondVideo}", videoBundleTotal: "Both videos for {bundleTotal}", payNote: "💳 Pay securely with Card, Apple Pay or Google Pay · One-time payment, no subscription", pricingFoot: "Free preview first — pay only if you love it.", swipeHint: "Swipe to see more →", priceCardTitle: "One price. No subscription.", priceCardVideo: "{video}", priceCardText: "Your full Christmas movie with music and snow — free preview first.", priceCardPhoto: "Just the photo? {photo} · Second video +{secondVideo}", heroNamesLead: "Made for:", sliderTitle: "See the magic happen", sliderBefore: "Your photo", sliderAfter: "Your movie", sliderHint: "Drag to see before and after ↔", testimonialsTitle: "What families are saying" };
const ES_EXTRA = { pricingTitle: "Elige cómo empezar", photoTag: "Empieza aquí", photoTitle: "📸 Foto Mágica", photoText: "Tu foto se convierte en una tarjeta navideña de cuento, sin marca de agua. La forma más fácil de empezar.", photoUpgrade: "¿Te encanta? Mejórala al video por +{upgrade}", videoTitle: "🎬 Video Completo", videoText: "Video animado con música y nieve cayendo, llega a tu correo en minutos.", videoBundle: "Paquete de 2 videos: agrega un 2º video por +{secondVideo}", videoBundleTotal: "Los dos videos por {bundleTotal}", payNote: "💳 Pago seguro con tarjeta, Apple Pay o Google Pay · Pago único, sin suscripción", pricingFoot: "Vista previa gratis primero — paga solo si te encanta.", swipeHint: "Desliza para ver más →", priceCardTitle: "Un solo precio. Sin suscripción.", priceCardVideo: "{video}", priceCardText: "Tu película de Navidad completa con música y nieve — vista previa gratis primero.", priceCardPhoto: "¿Solo la foto? {photo} · Segundo video +{secondVideo}", heroNamesLead: "Hecho para:", sliderTitle: "Mira la magia", sliderBefore: "Tu foto", sliderAfter: "Tu película", sliderHint: "Desliza para ver el antes y después ↔", testimonialsTitle: "Lo que dicen las familias" };

const PT_FAQS: Faq[] = [
  { q: "Como eu recebo meu vídeo?", a: "Ele chega no seu e-mail em poucos minutos, pronto para compartilhar. Se quiser, também pode receber no WhatsApp." },
  { q: "Quanto tempo demora?", a: "Poucos minutos depois do pagamento." },
  { q: "Posso pagar no Pix?", a: "Pode! No Pix você paga {videoPix} pelo vídeo, o mesmo preço do cartão, e o IOF (imposto da compra internacional) já está incluído: sem taxa extra no seu banco. Cartão, Apple Pay e Google Pay também funcionam." },
  { q: "Posso usar uma foto do meu cachorro ou gato?", a: "Pode sim — pets são ótimas estrelas de filme de Natal. Uma foto nítida do rostinho deles funciona melhor." },
  { q: "Qual foto funciona melhor?", a: "Uma foto nítida das pessoas que você quer no vídeo. Com os rostos bem visíveis fica melhor." },
  { q: "Posso mandar para a minha família?", a: "Claro! Encaminhe o e-mail ou compartilhe o vídeo pelo WhatsApp como quiser." },
  { q: "Posso ver antes de pagar?", a: "Sim — primeiro fazemos uma prévia grátis com a sua foto. Você só paga se amar." },
  { q: "E se eu não amar?", a: "Devolvemos seu dinheiro, sem perguntas." },
  { q: "É uma assinatura?", a: "Não. Um pagamento, nada de mensalidade." },
];

const FUNNEL_EN: Record<string, string> = {
  proofLine: "★★★★★ 4.98 · 868 of 874 people gave 5 stars",
  deadlineLine: "🎄 Order by Dec 22 for Christmas",
  guaranteeLine: "🛡️ 14-day money-back guarantee",
  emotionLine: "Made for the look on Mom's face on Christmas morning.",
  pairCaption: "Your real photo ➜ your Christmas movie",
  progress1: "Step 1 of 3 · Takes under 60 seconds",
  progress2: "Step 2 of 3 · Photo ready — see your free preview",
  progress3: "Step 3 of 3 · Your movie is ready to unlock",
  progress4: "Almost done — unlocking your movie",
  ownershipTitle: "🎬 {names}'s Christmas Movie Poster is ready!",
  ownershipSub: "You just made this — see your own movie poster before paying a cent. Unlock it and it's yours to keep forever.",
  tiersTitle: "Pick your Christmas gift",
  mostChosen: "⭐ Most Chosen",
  tierPhoto: "📸 Magic Photo",
  tierPhotoDesc: "Christmas card, no watermark",
  tierVideo: "🎬 Full Christmas Video",
  tierVideoDesc: "Movie with music & falling snow",
  tierBundle: "🎁 2-Video Family Bundle",
  tierBundleDesc: "2nd video half price",
  buyPhoto: "Get My Photo — {price}",
  bumpTitle: "🎁 50% OFF Add-On: Add a 2nd Christmas video for just +{addOn} (reg. {reg})",
  bumpSub: "Make one for the other side of the family too — one tap.",
  bumpHeading: "One more gift before checkout?",
  bumpContinue: "Continue to secure checkout — {total}",
  bumpNo: "No thanks, just one video",
};
const FUNNEL_ES: Record<string, string> = {
  proofLine: "★★★★★ 4.98 · 868 de 874 personas dieron 5 estrellas",
  deadlineLine: "🎄 Pide antes del 22 de dic para Navidad",
  guaranteeLine: "🛡️ Garantía de devolución de 14 días",
  emotionLine: "Hecho para emocionar a tu familia en Navidad.",
  pairCaption: "Tu foto real ➜ tu película de Navidad",
  progress1: "Paso 1 de 3 · Toma menos de 1 minuto",
  progress2: "Paso 2 de 3 · Foto lista — mira tu vista previa gratis",
  progress3: "Paso 3 de 3 · Tu película está lista",
  progress4: "Casi listo — desbloqueando tu película",
  ownershipTitle: "🎬 ¡El póster de la película de Navidad de {names} está listo!",
  ownershipSub: "Acabas de crearlo — mira tu propio póster antes de pagar un centavo. Desbloquéalo y es tuyo para siempre.",
  tiersTitle: "Elige tu regalo de Navidad",
  mostChosen: "⭐ Más elegido",
  tierPhoto: "📸 Foto Mágica",
  tierPhotoDesc: "Tarjeta navideña sin marca de agua",
  tierVideo: "🎬 Video de Navidad Completo",
  tierVideoDesc: "Película con música y nieve",
  tierBundle: "🎁 Paquete Familiar 2 Videos",
  tierBundleDesc: "2.º video a mitad de precio",
  buyPhoto: "Quiero mi foto — {price}",
  bumpTitle: "🎁 Extra al 50% OFF: Agrega un 2.º video por solo +{addOn} (normal {reg})",
  bumpSub: "Haz otro para el otro lado de la familia — con un toque.",
  bumpHeading: "¿Un regalo más antes de pagar?",
  bumpContinue: "Continuar al pago seguro — {total}",
  bumpNo: "No, gracias, solo un video",
};
const FUNNEL_PT: Record<string, string> = {
  proofLine: "★★★★★ 4,98 · 868 de 874 pessoas deram 5 estrelas",
  deadlineLine: "🎄 Peça até 22/12 para o Natal",
  guaranteeLine: "🛡️ Garantia de 14 dias ou seu dinheiro de volta",
  emotionLine: "Feito para emocionar sua família na noite de Natal.",
  pairCaption: "Sua foto real ➜ seu filme de Natal",
  progress1: "Passo 1 de 3 · Leva menos de 1 minuto",
  progress2: "Passo 2 de 3 · Foto pronta — veja a prévia grátis",
  progress3: "Passo 3 de 3 · Seu filme está pronto",
  progress4: "Quase lá — liberando seu filme",
  ownershipTitle: "🎬 O Filme de Natal de {names} está pronto!",
  ownershipSub: "Vocês acabaram de criar isso — veja a sua prévia antes de pagar um centavo. Libere e o filme completo, com música e animação em HD, é seu para sempre.",
  tiersTitle: "Escolha seu presente de Natal",
  mostChosen: "⭐ Mais escolhido",
  tierPhoto: "📸 Foto Mágica",
  tierPhotoDesc: "Cartão de Natal sem marca d’água",
  tierVideo: "🎬 Vídeo de Natal Completo",
  tierVideoDesc: "Filme com música e neve caindo",
  tierBundle: "🎁 Pacote Família 2 Vídeos",
  tierBundleDesc: "2º vídeo pela metade do preço",
  buyPhoto: "Quero a foto — {price}",
  bumpTitle: "🎁 Extra pela metade do preço: Adicione um 2º vídeo de Natal por +{addOn}",
  bumpSub: "Faça outro para o outro lado da família — com 1 toque.",
  bumpHeading: "Mais um presente antes de pagar?",
  bumpContinue: "Continuar para o pagamento seguro — {total}",
  bumpNo: "Não, obrigado, só um vídeo",
};


const DE_HOME: Record<string, string> = {
  title: "Verwandeln Sie Ihr Foto in Ihren eigenen Weihnachtsfilm",
  sub: "Für Paare, Familien, Großeltern – und Haustiere. Wählen Sie ein Foto, geben Sie die Namen ein und sehen Sie zuerst die kostenlose Vorschau.",
  cta: "Meine kostenlose Vorschau ansehen",
  price: "Erst die kostenlose Vorschau – zahlen Sie nur, wenn sie Ihnen gefällt · Heute Abend fertig",
  guarantee: "14 Tage Geld-zurück-Garantie.",
  heroNamesLead: "Gemacht für:",
  swipeHint: "Wischen Sie für mehr →",
  sliderTitle: "Sehen Sie die Magie",
  sliderBefore: "Ihr Foto",
  sliderAfter: "Ihr Film",
  sliderHint: "Ziehen Sie für Vorher und Nachher ↔",
  heroLabel: "Ihr Film",
  heroPhotoLabel: "Ihr Foto",
  pricingTitle: "Wählen Sie, wie Sie starten",
  photoTag: "Hier beginnen",
  photoTitle: "📸 Magisches Foto",
  photoText: "Aus Ihrem Foto wird eine Weihnachtskarte im Zeichentrickstil, ohne Wasserzeichen. Der einfachste Einstieg.",
  photoUpgrade: "Gefällt es Ihnen? Upgrade auf das Video für +{upgrade}",
  videoTitle: "🎬 Vollständiges Video",
  videoText: "Animiertes Video mit Musik und fallendem Schnee, in wenigen Minuten in Ihrem Postfach.",
  videoBundle: "Zweites Video für +{secondVideo} dazu",
  pricingFoot: "Erst die kostenlose Vorschau – zahlen Sie nur, wenn sie Ihnen gefällt.",
  payNote: "💳 Sicher bezahlen mit Karte, Apple Pay oder Google Pay",
  see: "Sehen Sie, was Sie bekommen",
  how: "So funktioniert es",
  qa: "Häufige Fragen",
  sticky: "Meine kostenlose Vorschau ansehen",
};
const DE_FAQS: Faq[] = [
  { q: "Wie erhalte ich mein Video?", a: "Es kommt in wenigen Minuten per E-Mail zu Ihnen und ist sofort bereit zum Teilen." },
  { q: "Wie lange dauert es?", a: "Nach der Zahlung nur wenige Minuten." },
  { q: "Wie kann ich bezahlen?", a: "Sicher über Stripe – per Karte, Apple Pay oder Google Pay. Sie zahlen einmalig {video} für das Video, ohne Abo." },
  { q: "Kann ich ein Foto von meinem Hund oder meiner Katze verwenden?", a: "Sehr gern – Haustiere sind wunderbare Weihnachtsstars. Ein scharfes Foto vom Gesicht funktioniert am besten." },
  { q: "Welches Foto eignet sich am besten?", a: "Ein scharfes Foto der Personen, die im Video vorkommen sollen. Gut sichtbare Gesichter geben das schönste Ergebnis." },
  { q: "Kann ich es an meine Familie schicken?", a: "Natürlich! Leiten Sie die E-Mail weiter oder teilen Sie das Video per Messenger." },
  { q: "Kann ich es ansehen, bevor ich bezahle?", a: "Ja – zuerst erstellen wir eine kostenlose Vorschau mit Ihrem Foto. Sie zahlen nur, wenn sie Ihnen gefällt." },
  { q: "Und wenn es mir nicht gefällt?", a: "Dann erstatten wir Ihnen Ihr Geld – 14 Tage Geld-zurück-Garantie, ohne Wenn und Aber." },
  { q: "Ist das ein Abonnement?", a: "Nein. Sie zahlen einmal, es gibt keine monatlichen Kosten." },
];
const FUNNEL_DE: Record<string, string> = {
  proofLine: "★★★★★ 4,98 · 868 von 874 Personen gaben 5 Sterne",
  deadlineLine: "🎄 Bis 22. Dezember bestellen – rechtzeitig zu Weihnachten",
  guaranteeLine: "🛡️ 14 Tage Geld-zurück-Garantie",
  emotionLine: "Gemacht für das Strahlen in Mamas Gesicht am Weihnachtsmorgen.",
  pairCaption: "Ihr echtes Foto ➜ Ihr Weihnachtsfilm",
  progress1: "Schritt 1 von 3 · Dauert weniger als 1 Minute",
  progress2: "Schritt 2 von 3 · Foto bereit – sehen Sie Ihre kostenlose Vorschau",
  progress3: "Schritt 3 von 3 · Ihr Film ist bereit zum Freischalten",
  progress4: "Fast geschafft – Ihr Film wird freigeschaltet",
  ownershipTitle: "🎬 Das Weihnachtsfilm-Poster von {names} ist fertig!",
  ownershipSub: "Das haben Sie gerade selbst erstellt – sehen Sie Ihr eigenes Filmposter, bevor Sie einen Cent zahlen. Schalten Sie es frei, und der vollständige Film mit Musik und HD-Animation gehört Ihnen für immer.",
  tiersTitle: "Wählen Sie Ihr Weihnachtsgeschenk",
  mostChosen: "⭐ Am häufigsten gewählt",
  tierPhoto: "📸 Magisches Foto",
  tierPhotoDesc: "Weihnachtskarte ohne Wasserzeichen",
  tierVideo: "🎬 Vollständiges Weihnachtsvideo",
  tierVideoDesc: "Film mit Musik und fallendem Schnee",
  tierBundle: "🎁 Familien-Paket mit 2 Videos",
  tierBundleDesc: "2. Video zum halben Preis",
  buyPhoto: "Mein Foto holen — {price}",
  bumpTitle: "🎁 50 % Rabatt: Ein 2. Weihnachtsvideo für nur +{addOn} (sonst {reg})",
  bumpSub: "Erstellen Sie eines für die andere Seite der Familie – mit einem Fingertipp.",
  bumpHeading: "Noch ein Geschenk vor der Kasse?",
  bumpContinue: "Weiter zur sicheren Zahlung — {total}",
  bumpNo: "Nein danke, nur ein Video",
  startTitle: "Verwandeln Sie ein Familienfoto in einen magischen Weihnachtsfilm 🎄",
  startFree: "Kostenlos · ohne Anmeldung · zahlen Sie nur, wenn es Ihnen gefällt",
  startBuy: "Vollständiges Video freischalten — {video}",
  startPayLine: "Sicher bezahlen mit Karte, Apple Pay oder Google Pay",
  startPayNote: "Einmalzahlung, kein Abo. Sie zahlen genau {video}.",
  startAnchorLabel: "Weihnachtspreis",
  startSampleLine: "Vollständiges Video in HD — {video}",
};

const placeholderTestimonials = (): Testimonial[] => [1, 2, 3].map((n) => ({ quote: "[Depoimento " + n + " — aguardando aprovação]", who: "[Nome — Cidade, UF]", approved: false }));

export const DEFAULT_CONFIG: SiteConfig = {
  version: 2,
  prices: {
    // EN/US cut approved 2026-12-14: video $13.50, photo $8, 2nd video half price +$6.75 (bundle $20.25), upgrade $5.50 (= video - photo).
    usd: { video: 1350, photo: 800, upgrade: 550, bundleAddOn: 675 },
    usdEs: { video: 3999, photo: 1499, upgrade: 2500, bundleAddOn: 1999 },
    brl: { video: 4990, photo: 2490, upgrade: 2500, bundleAddOn: 2490 },
    eur: { video: 3490, photo: 1790, upgrade: 1700, bundleAddOn: 1745 },
    anchorEur: 0, // crossed-out anchor removed everywhere (never charged)
    pixDiscountPct: 0,
    absorbPixIof: true,
    startPixBrl: 4990,
  },
  toggles: {
    showSnow: false, showAnnouncement: false, showTestimonials: false, showTicker: false, showPhotoEntry: true, showWhatsAppField: true,
    showSlider: true, showCarousel: true, showSteps: true, showFaq: true, showStickyCta: true, showHeroNames: true, showUrgency: true,
  },
  settings: { metaPixelId: "", previewLimitPer24h: 3, watermarkText: "PREVIEW  •  magicchristmasvideo.shop", abandonedDelayMinutes: 60, tickerText: "", supportWhatsapp: "", pixRecoveryMinutes: 20 },
  theme: { pine: "#165B33", berry: "#B3121F", gold: "#E0A526", cream: "#FFF8EC", ink: "#2B1A14", customCss: "" },
  media: { heroVideo: "", heroPoster: "", heroPhoto: "", sliderBefore: "", sliderAfter: "", examples: [] },
  copy: {
    en: {
      seo: { title: "Magic Christmas Video — Turn your photo into a Christmas movie", description: "Turn any photo into a magical Christmas video. Free preview first. {video} one time." },
      announcement: "🎄 Order by Dec 22 — ready tonight, in time for Christmas!",
      footer: "",
      home: { ...homeStrings("en"), ...EN_EXTRA },
      heroNames: ["Grandma", "Mom & Dad", "Max the dog", "My sweetheart", "The whole family"],
      exampleTitles: [...HOME_T.en.titles],
      steps: [...HOME_T.en.steps],
      faqs: HOME_T.en.faqs.map((f) => ({ ...f })),
      trustLines: ["Free preview", "Secure Stripe checkout", "Card · Apple Pay · Google Pay", "Ready tonight", "Photo only used to make your video"],
      testimonials: [],
      create: strings(CREATE_T.en),
      delivery: strings(DELIVERY_T.en),
      email: { abandonedSubject: "Your Christmas video is waiting 🎄", abandonedHeading: "Your Christmas video is waiting", abandonedBody: "Your Christmas video is waiting — finish it for {video} and it will be in your inbox in a few minutes.", abandonedButton: "Finish My Video" },
      funnel: FUNNEL_EN,
    },
    es: {
      seo: { title: "Video Mágico de Navidad — Video de Navidad con tu foto", description: "Convierte cualquier foto en un video mágico de Navidad. {video} pago único." },
      announcement: "🎄 Pide antes del 22 de diciembre — ¡listo esta noche para Navidad!",
      footer: "",
      home: { ...homeStrings("es"), ...ES_EXTRA },
      heroNames: ["la abuela", "mamá y papá", "tu perrito", "tu pareja", "toda la familia"],
      exampleTitles: [...(HOME_T.es.titles ?? [])],
      steps: [...HOME_T.es.steps],
      faqs: HOME_T.es.faqs.map((f) => ({ ...f })),
      trustLines: ["Vista previa gratis", "Pago seguro con Stripe", "Tarjeta · Apple Pay · Google Pay", "Lista esta noche", "Tu foto solo se usa para tu video"],
      testimonials: [],
      create: strings(CREATE_T.es),
      delivery: strings(DELIVERY_T.es),
      email: { abandonedSubject: "Tu video de Navidad te está esperando 🎄", abandonedHeading: "Tu video de Navidad te está esperando", abandonedBody: "Tu video de Navidad te está esperando — termínalo por {video} y llegará a tu correo en unos minutos.", abandonedButton: "Terminar mi video" },
      funnel: FUNNEL_ES,
    },
    "pt-br": {
      seo: { title: "Vídeo Mágico de Natal — Seu filme de Natal com a sua foto", description: "Transforme qualquer foto em um vídeo mágico de Natal. Prévia grátis. Pix sem IOF." },
      announcement: "🎄 Peça até 22/12 — pronto hoje à noite, a tempo do Natal!",
      footer: "",
      home: PT_HOME,
      heroNames: ["a vovó", "papai e mamãe", "seu cachorro", "o seu amor", "a família toda"],
      exampleTitles: ["Para o seu amor", "O filme de Natal do seu cachorro", "A família toda", "Um pequeno desejo de Natal", "Feliz Natal, vovó!"],
      steps: ["Conte para quem é.", "Envie sua foto.", "Veja seu pôster grátis primeiro.", "Seu filme chega por e-mail."],
      faqs: PT_FAQS,
      trustLines: ["Prévia grátis", "Pagamento seguro Stripe", "Pix", "Pronto hoje à noite", "Foto usada só para criar o vídeo"],
      testimonials: placeholderTestimonials(),
      create: strings(CREATE_T["pt-br"]),
      delivery: strings(DELIVERY_T["pt-br"]),
      email: { abandonedSubject: "Seu vídeo de Natal está esperando por você 🎄", abandonedHeading: "Seu vídeo de Natal está esperando por você", abandonedBody: "Seu vídeo de Natal está esperando — finalize por {video} e ele chega no seu e-mail em poucos minutos.", abandonedButton: "Finalizar meu vídeo" },
      funnel: FUNNEL_PT,
    },
    de: {
      seo: { title: "Magisches Weihnachtsvideo — Ihr Foto wird zum Weihnachtsfilm", description: "Verwandeln Sie jedes Foto in ein magisches Weihnachtsvideo. Erst kostenlose Vorschau. {video} einmalig." },
      announcement: "🎄 Bis 22. Dezember bestellen – heute Abend fertig, rechtzeitig zu Weihnachten!",
      footer: "",
      home: DE_HOME,
      heroNames: ["Oma", "Mama & Papa", "unser Hund", "mein Schatz", "die ganze Familie"],
      exampleTitles: ["Für Ihren Liebsten", "Der Weihnachtsfilm Ihres Hundes", "Die ganze Familie", "Ein kleiner Weihnachtswunsch", "Frohe Weihnachten, Oma!"],
      steps: ["Sagen Sie uns, für wen er ist.", "Fügen Sie Ihr Foto hinzu.", "Sehen Sie zuerst Ihr kostenloses Poster.", "Ihr Film kommt per E-Mail."],
      faqs: DE_FAQS,
      trustLines: ["Kostenlose Vorschau", "Sichere Zahlung über Stripe", "Karte · Apple Pay · Google Pay", "Heute Abend fertig", "Foto wird nur für Ihr Video verwendet"],
      testimonials: [],
      create: strings(CREATE_T.de),
      delivery: strings(DELIVERY_T.de),
      email: { abandonedSubject: "Ihr Weihnachtsvideo wartet auf Sie 🎄", abandonedHeading: "Ihr Weihnachtsvideo wartet auf Sie", abandonedBody: "Ihr Weihnachtsvideo wartet auf Sie – schließen Sie es für {video} ab, und es landet in wenigen Minuten in Ihrem Postfach.", abandonedButton: "Mein Video fertigstellen" },
      funnel: FUNNEL_DE,
    },
  },
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** Deep merge: objects merge key by key, arrays and scalars from 'over' replace 'base' when the type matches. */
export function deepMerge<T>(base: T, over: unknown): T {
  if (!isObj(base) || !isObj(over)) {
    if (over === undefined || over === null) return base;
    if (Array.isArray(base)) return (Array.isArray(over) ? over : base) as T;
    if (typeof base === "number") { const n = Number(over); return (Number.isFinite(n) ? n : base) as T; }
    if (typeof base === "boolean") return (typeof over === "boolean" ? over : base) as T;
    if (typeof base === "string") return (typeof over === "string" ? over : base) as T;
    return base;
  }
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) {
    out[k] = k in base ? deepMerge((base as Record<string, unknown>)[k], v) : v;
  }
  return out as T;
}

export function mergeConfig(stored: unknown): SiteConfig {
  // One-time migration (config v1 -> v2, 2026-12-14): a stored EN price table still at the
  // pre-cut defaults would override the approved US price cut, so drop it and let the new
  // defaults win. Any other stored EN prices (a deliberate admin edit) are kept, and once
  // /admin saves the merged v2 config this never runs again.
  if (isObj(stored) && Number(stored.version ?? 1) < 2 && isObj(stored.prices) && isObj(stored.prices.usd)) {
    const u = stored.prices.usd;
    if (u.video === 3999 && u.photo === 1499 && u.upgrade === 2500 && u.bundleAddOn === 1999) {
      const prices = { ...stored.prices };
      delete prices.usd;
      stored = { ...stored, prices };
    }
  }
  return deepMerge(DEFAULT_CONFIG, stored);
}

/** Problems that would break the site; returns [] when the config is OK. */
export function validateConfig(c: SiteConfig): string[] {
  const errs: string[] = [];
  for (const cur of ["usd", "usdEs", "brl", "eur"] as const) for (const [k, v] of Object.entries(c.prices[cur])) {
    if (!Number.isInteger(v) || v < 50 || v > 100000) errs.push("prices." + cur + "." + k + " must be whole cents between 50 and 100000 (e.g. 3999 = $39.99)");
  }
  if (!Number.isInteger(c.prices.anchorEur) || (c.prices.anchorEur !== 0 && c.prices.anchorEur < 50) || c.prices.anchorEur > 100000) errs.push("prices.anchorEur must be 0 (hide the crossed-out price) or whole cents between 50 and 100000 (6990 = 69,90 €)");
  if (!Number.isInteger(c.prices.startPixBrl) || c.prices.startPixBrl < 500 || c.prices.startPixBrl > 100000) errs.push("prices.startPixBrl must be whole centavos between 500 and 100000 (4990 = R$ 49,90)");
  if (c.settings.supportWhatsapp && !/^\d{12,13}$/.test(c.settings.supportWhatsapp)) errs.push("settings.supportWhatsapp must be digits with country code, e.g. 5511999999999 (or empty)");
  if (c.settings.pixRecoveryMinutes < 10 || c.settings.pixRecoveryMinutes > 1440) errs.push("settings.pixRecoveryMinutes must be 10–1440");
  if (c.prices.pixDiscountPct < 0 || c.prices.pixDiscountPct > 50) errs.push("prices.pixDiscountPct must be 0–50");
  if (c.settings.previewLimitPer24h < 1 || c.settings.previewLimitPer24h > 100) errs.push("settings.previewLimitPer24h must be 1–100");
  if (c.settings.abandonedDelayMinutes < 5 || c.settings.abandonedDelayMinutes > 60 * 24 * 3) errs.push("settings.abandonedDelayMinutes must be 5–4320");
  if (c.settings.metaPixelId && !/^\d{6,20}$/.test(c.settings.metaPixelId)) errs.push("settings.metaPixelId must be digits only (or empty for the built-in one)");
  for (const k of ["pine", "berry", "gold", "cream", "ink"] as const) if (!/^#[0-9a-fA-F]{6}$/.test(c.theme[k])) errs.push("theme." + k + " must be a hex color like #165B33");
  if (/<\/style/i.test(c.theme.customCss)) errs.push("theme.customCss cannot contain </style>");
  return errs;
}

// ---------- prices ----------
export const pixCents = (c: number, pct: number) => Math.round((c * (100 - pct)) / 100);
export const IOF_RATE = 0.035;
export type PriceTable = { video: number; photo: number; upgrade: number; bundleAddOn: number };
export type PayKind = "pix" | "card";

export function priceTable(c: SiteConfig, locale: Locale | null | undefined, pay: PayKind = "card"): PriceTable {
  const base = locale === "pt-br" ? c.prices.brl : locale === "de" ? c.prices.eur : locale === "es" ? c.prices.usdEs : c.prices.usd;
  if (locale !== "pt-br" || pay !== "pix") return { ...base };
  const p = c.prices.pixDiscountPct;
  return { video: pixCents(base.video, p), photo: pixCents(base.photo, p), upgrade: pixCents(base.upgrade, p), bundleAddOn: pixCents(base.bundleAddOn, p) };
}

export type Offer = "start" | "default";
export const toOffer = (v: unknown): Offer => (v === "start" ? "start" : "default");

/** BRL centavos charged for a /pt-br purchase. The /pt-br/start offer replaces the full-video Pix price. */
export function ptCents(c: SiteConfig, product: "video" | "photo" | "upgrade", bundle: boolean, pay: PayKind, offer: Offer = "default"): number {
  const P = priceTable(c, "pt-br", pay);
  if (product === "photo") return P.photo;
  if (product === "upgrade") return P.upgrade;
  const video = offer === "start" && pay === "pix" ? c.prices.startPixBrl : P.video;
  return video + (bundle ? bundleAddOnCents(c, pay, offer) : 0);
}

/** 2nd-video add-on. On the /start Pix offer it is exactly half of the displayed video price (truthful "50% off"). */
export function bundleAddOnCents(c: SiteConfig, pay: PayKind, offer: Offer = "default"): number {
  if (offer === "start" && pay === "pix") return Math.round(c.prices.startPixBrl / 2);
  return priceTable(c, "pt-br", pay).bundleAddOn;
}

export function quote(c: SiteConfig, product: "video" | "photo" | "upgrade", bundle: boolean, pay: PayKind, offer: Offer = "default") {
  const cents = ptCents(c, product, bundle, pay, offer);
  const iof = pay === "pix" && !c.prices.absorbPixIof ? Math.round(cents * IOF_RATE) : 0;
  return { cents, iof, total: cents + iof, label: money(cents, "brl"), iofLabel: money(iof, "brl"), totalLabel: money(cents + iof, "brl") };
}

/** Placeholder values available in every copy string: {video} {photo} {upgrade} {secondVideo} {bundleTotal} {pixPct} {videoPix} ... */
export function priceVars(c: SiteConfig, locale: Locale): Record<string, string> {
  const cur = locale === "pt-br" ? "brl" : locale === "de" ? "eur" : "usd";
  const P = priceTable(c, locale, "card");
  const v: Record<string, string> = {
    video: money(P.video, cur), photo: money(P.photo, cur), upgrade: money(P.upgrade, cur), secondVideo: money(P.bundleAddOn, cur),
    bundleTotal: money(P.video + P.bundleAddOn, cur), pixPct: String(c.prices.pixDiscountPct), max: "",
  };
  if (locale === "de") v.anchor = money(c.prices.anchorEur, "eur");
  if (locale === "pt-br") {
    const q = quote(c, "video", false, "pix"), qp = quote(c, "photo", false, "pix"), qu = quote(c, "upgrade", false, "pix"), qb = quote(c, "video", true, "pix");
    Object.assign(v, { videoPix: q.label, videoPixIof: q.iofLabel, videoPixTotal: q.totalLabel, photoPix: qp.label, upgradePix: qu.label, bundlePix: qb.label, secondVideoPix: money(priceTable(c, "pt-br", "pix").bundleAddOn, "brl") });
  }
  return v;
}

export function fill(s: string, vars: Record<string, string | number>): string {
  return String(s ?? "").replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
export function fillAll<T extends Record<string, string>>(o: T, vars: Record<string, string | number>): T {
  return Object.fromEntries(Object.entries(o).map(([k, s]) => [k, fill(s, vars)])) as T;
}

/** Public subset sent to the browser (everything is public copy/prices anyway, but keep it lean). */
export function publicConfig(c: SiteConfig, locale: Locale) {
  return { prices: c.prices, toggles: c.toggles, support: { whatsapp: c.settings.supportWhatsapp }, copy: { create: c.copy[locale].create, delivery: c.copy[locale].delivery, trustLines: c.copy[locale].trustLines, funnel: c.copy[locale].funnel } };
}
export type PublicConfig = ReturnType<typeof publicConfig>;

export const hexToRgb = (h: string) => { const n = parseInt(h.slice(1), 16); return (n >> 16) + " " + ((n >> 8) & 255) + " " + (n & 255); };
const shade = (h: string, f: number) => { const n = parseInt(h.slice(1), 16); return [(n >> 16), (n >> 8) & 255, n & 255].map((x) => Math.round(x * f)).join(" "); };
export function themeCss(c: SiteConfig): string {
  const t = c.theme;
  const ok = (x: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(x) ? x : d);
  const pine = ok(t.pine, "#165B33"), berry = ok(t.berry, "#B3121F"), gold = ok(t.gold, "#E0A526"), cream = ok(t.cream, "#FFF8EC"), ink = ok(t.ink, "#2B1A14");
  return ":root{--c-pine:" + hexToRgb(pine) + ";--c-pine-dark:" + shade(pine, 0.72) + ";--c-berry:" + hexToRgb(berry) + ";--c-berry-dark:" + shade(berry, 0.8) +
    ";--c-gold:" + hexToRgb(gold) + ";--c-gold-dark:" + shade(gold, 0.69) + ";--c-cream:" + hexToRgb(cream) + ";--c-ink:" + hexToRgb(ink) + "}";
}
