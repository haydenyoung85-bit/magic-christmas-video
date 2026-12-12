import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import HeroBeforeAfter from "@/components/HeroBeforeAfter";
import ExampleCard from "@/components/ExampleCard";
import StickyCreateButton from "@/components/StickyCreateButton";
import FunnelTracker from "@/components/FunnelTracker";
import PixelEvent from "@/components/PixelEvent";
import { examples as examplesEn, examplesEs } from "@/lib/examples";
import { localePath, type Locale } from "@/lib/locale";

const T = {
  en: {
    title: "Turn Your Photo Into Your Own Christmas Movie",
    alt: "Example Christmas video card made from a family photo",
    photoAlt: "Original family photo",
    from: ["From this", "photo →"],
    sub: "For couples, families, grandmas — and pets. Pick a photo, type the names, see your free preview first.",
    cta: "See My Free Preview",
    price: "Free preview first — pay only if you love it · Ready tonight",
    trust: "Delivered to your email in a few minutes · Secure checkout with Stripe · Your photo is only used to make your video",
    guarantee: "Love it or your money back.",
    see: "See what you get",
    how: "How it works",
    steps: ["Choose a photo.", "Type the names.", "See your free preview first — pay $39.99 only if you love it.", "Receive your video by email in a few minutes."],
    qa: "Questions and answers",
    sticky: "Create My Video",
    faqs: [
      { q: "How do I get my video?", a: "Delivered to your email in a few minutes, ready to share." },
      { q: "How long does it take?", a: "A few minutes after checkout." },
      { q: "Can I use a photo of my dog or cat?", a: "Yes — pets make great Christmas movie stars. A clear photo of their face works best." },
      { q: "What photo works best?", a: "A clear photo of the people you want in the video. Faces visible works best." },
      { q: "Can I send it to my family?", a: "Yes — forward the email or share the video however you like." },
      { q: "Can I see it before I pay?", a: "Yes — we make a free preview from your photo first. You only pay if you love it." },
      { q: "What if I don't love it?", a: "Money-back guarantee, no questions asked." },
      { q: "Is this a subscription?", a: "No. One payment, one video, nothing else to buy." },
    ],
    titles: undefined as string[] | undefined,
  },
  es: {
    title: "Convierte tu foto en tu propia película de Navidad",
    alt: "Ejemplo de tarjeta de Navidad en video hecha con una foto familiar",
    photoAlt: "Foto familiar original",
    from: ["De esta", "foto →"],
    sub: "Para parejas, familias, abuelas — y mascotas. Elige una foto, escribe los nombres y mira tu vista previa gratis primero.",
    cta: "Ver mi vista previa gratis",
    price: "Vista previa gratis primero — paga solo si te encanta · Lista esta noche",
    trust: "Llega a tu correo en unos minutos · Pago seguro con Stripe · Tu foto solo se usa para hacer tu video",
    guarantee: "Si no te encanta, te devolvemos tu dinero.",
    see: "Mira lo que recibes",
    how: "Cómo funciona",
    steps: ["Elige una foto.", "Escribe los nombres.", "Mira tu vista previa gratis — paga $39.99 solo si te encanta.", "Recibe tu video por correo en unos minutos."],
    qa: "Preguntas frecuentes",
    sticky: "Crear mi video",
    faqs: [
      { q: "¿Cómo recibo mi video?", a: "Llega a tu correo en unos minutos, listo para compartir." },
      { q: "¿Cuánto tiempo tarda?", a: "Unos minutos después de pagar." },
      { q: "¿Puedo usar una foto de mi perro o gato?", a: "Sí — las mascotas son grandes estrellas de películas de Navidad. Una foto clara de su cara funciona mejor." },
      { q: "¿Qué foto funciona mejor?", a: "Una foto clara de las personas que quieres en el video. Mejor si se ven bien las caras." },
      { q: "¿Se lo puedo enviar a mi familia?", a: "¡Claro! Reenvía el correo o comparte el video como quieras." },
      { q: "¿Puedo verlo antes de pagar?", a: "Sí — primero hacemos una vista previa gratis con tu foto. Solo pagas si te encanta." },
      { q: "¿Y si no me encanta?", a: "Te devolvemos tu dinero, sin preguntas." },
      { q: "¿Es una suscripción?", a: "No. Un solo pago, un video, nada más que comprar." },
    ],
    titles: ["Para tu pareja", "La película de Navidad de tu perro", "Toda la familia", "Un pequeño deseo de Navidad", "¡Feliz Navidad, abuela!"],
  },
  "pt-br": {
    title: "Transforme sua foto no seu próprio filme de Natal",
    alt: "Exemplo de cartão de Natal em vídeo feito com uma foto de família",
    photoAlt: "Foto original da família",
    from: ["Desta", "foto →"],
    sub: "Para casais, famílias, avós — e pets. Escolha uma foto, escreva os nomes e veja a prévia grátis primeiro.",
    cta: "Ver minha prévia grátis",
    price: "Prévia grátis primeiro — pague só se amar · Pronto hoje à noite",
    trust: "Chega no seu e-mail em poucos minutos · Pagamento seguro com Stripe · Sua foto só é usada para fazer o seu vídeo",
    guarantee: "Amou ou seu dinheiro de volta.",
    see: "Veja o que você recebe",
    how: "Como funciona",
    steps: ["Escolha uma foto.", "Escreva os nomes.", "Veja sua prévia grátis primeiro — pague R$ 99,90 só se amar.", "Receba seu vídeo por e-mail em poucos minutos."],
    qa: "Perguntas frequentes",
    sticky: "Criar meu vídeo",
    faqs: [
      { q: "Como eu recebo meu vídeo?", a: "Ele chega no seu e-mail em poucos minutos, pronto para compartilhar." },
      { q: "Quanto tempo demora?", a: "Poucos minutos depois do pagamento." },
      { q: "Posso usar uma foto do meu cachorro ou gato?", a: "Pode sim — pets são ótimas estrelas de filme de Natal. Uma foto nítida do rostinho deles funciona melhor." },
      { q: "Qual foto funciona melhor?", a: "Uma foto nítida das pessoas que você quer no vídeo. Com os rostos bem visíveis fica melhor." },
      { q: "Posso mandar para a minha família?", a: "Claro! Encaminhe o e-mail ou compartilhe o vídeo como quiser." },
      { q: "Posso ver antes de pagar?", a: "Sim — primeiro fazemos uma prévia grátis com a sua foto. Você só paga se amar." },
      { q: "E se eu não amar?", a: "Devolvemos seu dinheiro, sem perguntas." },
      { q: "É uma assinatura?", a: "Não. Um pagamento, um vídeo, nada mais para comprar." },
    ],
    titles: ["Para o seu amor", "O filme de Natal do seu cachorro", "A família toda", "Um pequeno desejo de Natal", "Feliz Natal, vovó!"],
  },
};

export default function HomeContent({ locale }: { locale: Locale }) {
  const t = T[locale];
  // pt-br reuses the English example clips (greeting burned in) with Portuguese titles.
  const examples = locale === "es" ? examplesEs : examplesEn;
  const heroExample = examples[0];
  const create = localePath(locale, "/create");

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang={locale} />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: locale }} />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">{t.title}</h1>

        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.sub}</p>

        <HeroBeforeAfter ex={heroExample} locale={locale} />

        <Link id="hero-cta" href={create} className="btn btn-red !min-h-[66px] !text-2xl">
          {t.cta}
        </Link>

        <p className="text-base font-bold leading-snug text-pine sm:text-lg">{t.price}</p>
      </section>

      <section className="space-y-2 text-center">
        <p className="text-lg text-pine">{t.trust}</p>
        <p className="text-lg font-bold text-berry">{t.guarantee}</p>
        <ChristmasUrgency locale={locale} />
      </section>

      <section className="space-y-3">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">{t.see}</h2>
        {examples.map((ex, i) => (
          <ExampleCard key={ex.title} ex={t.titles ? { ...ex, title: t.titles[i] ?? ex.title } : ex} locale={locale} />
        ))}
      </section>

      <section className="card space-y-2">
        <h2 className="font-heading text-2xl font-semibold text-pine">{t.how}</h2>
        <ol className="list-decimal space-y-1 pl-6 text-xl">
          {t.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>

      <section className="card space-y-4">
        <h2 className="font-heading text-2xl font-semibold text-pine">{t.qa}</h2>
        <dl className="space-y-4">
          {t.faqs.map((f) => (
            <div key={f.q} className="space-y-1">
              <dt className="text-xl font-bold text-berry">{f.q}</dt>
              <dd className="text-xl">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Link id="final-cta" href={create} className="btn btn-red">
        {t.cta}
      </Link>

      <StickyCreateButton href={create} label={t.sticky} />
    </div>
  );
}
