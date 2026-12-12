import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import ExampleCard from "@/components/ExampleCard";
import StickyCreateButton from "@/components/StickyCreateButton";
import FunnelTracker from "@/components/FunnelTracker";
import PixelEvent from "@/components/PixelEvent";
import { examples as examplesEn, examplesEs } from "@/lib/examples";
import type { Locale } from "@/lib/locale";

const T = {
  en: {
    title: "Turn Your Photo Into a Christmas Video Card",
    alt: "Example Christmas video card made from a family photo",
    photoAlt: "Original family photo",
    from: ["From this", "photo →"],
    cta: "See My Free Preview",
    price: "Free preview first — pay only if you love it · Christmas sale: $9.49 one time",
    trust: "Delivered to your email in a few minutes · Secure checkout with Stripe · Your photo is only used to make your video",
    guarantee: "Love it or your money back.",
    see: "See what you get",
    how: "How it works",
    steps: ["Choose a photo.", "Type the names.", "See your free preview first — pay $9.49 only if you love it.", "Receive your video by email in a few minutes."],
    qa: "Questions and answers",
    sticky: "Create My Video",
    faqs: [
      { q: "How do I get my video?", a: "Delivered to your email in a few minutes, ready to share." },
      { q: "How long does it take?", a: "A few minutes after checkout." },
      { q: "What photo works best?", a: "A clear photo of the people you want in the video. Faces visible works best." },
      { q: "Can I send it to my family?", a: "Yes — forward the email or share the video however you like." },
      { q: "Can I see it before I pay?", a: "Yes — we make a free preview from your photo first. You only pay if you love it." },
      { q: "What if I don't love it?", a: "Money-back guarantee, no questions asked." },
      { q: "Is this a subscription?", a: "No. One payment, one video, nothing else to buy." },
    ],
    titles: undefined as string[] | undefined,
  },
  es: {
    title: "Convierte tu foto en una tarjeta de Navidad en video",
    alt: "Ejemplo de tarjeta de Navidad en video hecha con una foto familiar",
    photoAlt: "Foto familiar original",
    from: ["De esta", "foto →"],
    cta: "Ver mi vista previa gratis",
    price: "Primero tu vista previa gratis — paga solo si te encanta · Oferta de Navidad: $9.49 pago único",
    trust: "Llega a tu correo en unos minutos · Pago seguro con Stripe · Tu foto solo se usa para hacer tu video",
    guarantee: "Si no te encanta, te devolvemos tu dinero.",
    see: "Mira lo que recibes",
    how: "Cómo funciona",
    steps: ["Elige una foto.", "Escribe los nombres.", "Mira tu vista previa gratis — paga $9.49 solo si te encanta.", "Recibe tu video por correo en unos minutos."],
    qa: "Preguntas frecuentes",
    sticky: "Crear mi video",
    faqs: [
      { q: "¿Cómo recibo mi video?", a: "Llega a tu correo en unos minutos, listo para compartir." },
      { q: "¿Cuánto tiempo tarda?", a: "Unos minutos después de pagar." },
      { q: "¿Qué foto funciona mejor?", a: "Una foto clara de las personas que quieres en el video. Mejor si se ven bien las caras." },
      { q: "¿Se lo puedo enviar a mi familia?", a: "¡Claro! Reenvía el correo o comparte el video como quieras." },
      { q: "¿Puedo verlo antes de pagar?", a: "Sí — primero hacemos una vista previa gratis con tu foto. Solo pagas si te encanta." },
      { q: "¿Y si no me encanta?", a: "Te devolvemos tu dinero, sin preguntas." },
      { q: "¿Es una suscripción?", a: "No. Un solo pago, un video, nada más que comprar." },
    ],
    titles: ["Toda la familia", "Un pequeño deseo de Navidad", "¡Feliz Navidad, abuela!"],
  },
};

export default function HomeContent({ locale }: { locale: Locale }) {
  const t = T[locale];
  const examples = locale === "es" ? examplesEs : examplesEn;
  const heroExample = examples[0];
  const create = locale === "es" ? "/es/create" : "/create";

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang={locale} />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: locale }} />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">{t.title}</h1>

        <div className="relative mx-auto flex justify-center">
          <div className="relative h-[300px] aspect-[9/16] overflow-hidden rounded-2xl border-4 border-pine/20 bg-black shadow-lg sm:h-[360px]">
            <video
              src={heroExample.video}
              poster={heroExample.poster}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              aria-label={t.alt}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1.5 rounded-xl border-2 border-white bg-white/95 p-1 shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={heroExample.photo} alt={t.photoAlt} className="h-12 w-12 rounded-lg object-cover" />
              <span className="pr-1.5 text-left text-xs font-extrabold leading-tight text-pine">
                {t.from[0]}
                <br />
                {t.from[1]}
              </span>
            </div>
          </div>
        </div>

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
