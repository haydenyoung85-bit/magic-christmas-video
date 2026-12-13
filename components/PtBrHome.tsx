import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import ExampleCard from "@/components/ExampleCard";
import StickyCreateButton from "@/components/StickyCreateButton";
import FunnelTracker from "@/components/FunnelTracker";
import PixelEvent from "@/components/PixelEvent";
import PtHeroVideo from "@/components/PtHeroVideo";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import PtTrustLines from "@/components/PtTrustLines";
import PtTestimonials from "@/components/PtTestimonials";
import { examples } from "@/lib/examples";
import { ptQuote } from "@/lib/ptbr";

const TITLES = ["Para o seu amor", "O filme de Natal do seu cachorro", "A família toda", "Um pequeno desejo de Natal", "Feliz Natal, vovó!"];

const FAQS = [
  { q: "Como eu recebo meu vídeo?", a: "Ele chega no seu e-mail em poucos minutos, pronto para compartilhar. Se quiser, também pode receber no WhatsApp." },
  { q: "Quanto tempo demora?", a: "Poucos minutos depois do pagamento." },
  { q: "Posso pagar no Pix?", a: "Pode! No Pix você tem 10% OFF. Como a compra é internacional, o seu banco soma 3,5% de IOF ao valor (ex.: vídeo no Pix R$ 89,91 + R$ 3,15 de IOF = R$ 93,06). Cartão, Apple Pay e Google Pay também funcionam, no preço normal." },
  { q: "Posso usar uma foto do meu cachorro ou gato?", a: "Pode sim — pets são ótimas estrelas de filme de Natal. Uma foto nítida do rostinho deles funciona melhor." },
  { q: "Qual foto funciona melhor?", a: "Uma foto nítida das pessoas que você quer no vídeo. Com os rostos bem visíveis fica melhor." },
  { q: "Posso mandar para a minha família?", a: "Claro! Encaminhe o e-mail ou compartilhe o vídeo pelo WhatsApp como quiser." },
  { q: "Posso ver antes de pagar?", a: "Sim — primeiro fazemos uma prévia grátis com a sua foto. Você só paga se amar." },
  { q: "E se eu não amar?", a: "Devolvemos seu dinheiro, sem perguntas." },
  { q: "É uma assinatura?", a: "Não. Um pagamento, nada de mensalidade." },
];

function Pix10() {
  return <span className="inline-block rounded-full bg-pine px-2.5 py-0.5 text-sm font-extrabold uppercase tracking-wide text-white">10% OFF no Pix</span>;
}

export default function PtBrHome() {
  const create = "/pt-br/create";
  const ex = examples[0];
  const slide = examples[2];
  const vid = { reg: ptQuote("video", false, "card"), pix: ptQuote("video", false, "pix"), bun: ptQuote("video", true, "card"), bunPix: ptQuote("video", true, "pix") };
  const pho = { reg: ptQuote("photo", false, "card"), pix: ptQuote("photo", false, "pix") };
  const upg = { reg: ptQuote("upgrade", false, "card"), pix: ptQuote("upgrade", false, "pix") };

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" lang="pt-br" />
      <PixelEvent event="ViewContent" params={{ content_name: "Homepage", language: "pt-br" }} />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">Transforme sua foto no seu próprio filme de Natal</h1>
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">Para casais, famílias, avós — e pets. Escolha uma foto, escreva os nomes e veja a prévia grátis primeiro.</p>
        <PtHeroVideo ex={ex} />
        <Link id="hero-cta" href={create} className="btn btn-red !min-h-[66px] !text-2xl">
          Ver minha prévia grátis
        </Link>
        <p className="text-base font-bold leading-snug text-pine sm:text-lg">Prévia grátis primeiro — pague só se amar · Pronto hoje à noite</p>
      </section>

      <section className="space-y-3 text-center">
        <PtTrustLines />
        <p className="text-lg font-bold text-berry">Amou ou seu dinheiro de volta.</p>
        <ChristmasUrgency locale="pt-br" />
      </section>

      <section className="space-y-3">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">Veja a mágica acontecer</h2>
        <BeforeAfterSlider
          before={slide.photo}
          after={slide.poster ?? slide.photo}
          beforeLabel="Sua foto"
          afterLabel="Seu filme"
          hint="Arraste para ver antes e depois ↔"
          alt="Compare a foto original com o desenho de Natal"
        />
      </section>

      <section className="space-y-3" data-testid="pt-pricing">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">Escolha como começar</h2>
        <div className="text-center"><Pix10 /></div>

        <div className="relative rounded-3xl border-4 border-berry bg-paper p-4 shadow-md">
          <span className="absolute -top-3.5 left-4 rounded-full bg-berry px-3 py-0.5 text-sm font-extrabold text-white">Comece por aqui</span>
          <h3 className="font-heading text-2xl font-semibold text-berry">📸 Foto Mágica — <span className="whitespace-nowrap">{pho.reg.label}</span></h3>
          <p className="text-xl font-bold text-pine">{pho.pix.label} no Pix <span className="text-base font-semibold text-ink/70">(+ {pho.pix.iofLabel} IOF = {pho.pix.totalLabel} total)</span></p>
          <p className="mt-1 text-lg">Sua foto vira um cartão de Natal de desenho animado, sem marca d’água. O jeito mais fácil de começar.</p>
          <p className="mt-2 rounded-xl bg-white p-2 text-lg font-bold text-pine">Gostou? Faça o upgrade para vídeo por +{upg.reg.label} <span className="font-semibold text-ink/70">({upg.pix.label} no Pix)</span></p>
        </div>

        <div className="rounded-3xl border-4 border-pine bg-paper p-4 shadow-md">
          <h3 className="font-heading text-2xl font-semibold text-pine">🎬 Vídeo Completo — <span className="whitespace-nowrap">{vid.reg.label}</span></h3>
          <p className="text-xl font-bold text-pine">{vid.pix.label} no Pix <span className="text-base font-semibold text-ink/70">(+ {vid.pix.iofLabel} IOF = {vid.pix.totalLabel} total)</span></p>
          <p className="mt-1 text-lg">Vídeo animado com música e neve caindo, entregue no seu e-mail (e no WhatsApp, se quiser).</p>
          <p className="mt-2 rounded-xl bg-white p-2 text-lg font-bold text-pine">+ 2º vídeo por +R$ 49,90 <span className="font-semibold text-ink/70">(os dois por {vid.bun.label} · {vid.bunPix.label} no Pix)</span></p>
        </div>

        <p className="text-center text-base text-ink/75">No Pix, a compra é internacional: o seu banco soma 3,5% de IOF ao valor. Cartão, Apple Pay e Google Pay no preço normal.</p>
        <Link href={create} className="btn btn-red">Ver minha prévia grátis</Link>
        <p className="text-center text-lg font-bold text-pine">Prévia grátis primeiro — pague só se amar.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">Veja o que você recebe</h2>
        {examples.map((e, i) => (
          <ExampleCard key={e.title} ex={{ ...e, title: TITLES[i] ?? e.title }} locale="pt-br" />
        ))}
      </section>

      <PtTestimonials />

      <section className="card space-y-2">
        <h2 className="font-heading text-2xl font-semibold text-pine">Como funciona</h2>
        <ol className="list-decimal space-y-1 pl-6 text-xl">
          <li>Escolha uma foto.</li>
          <li>Escreva os nomes.</li>
          <li>Veja sua prévia grátis primeiro — pague só se amar.</li>
          <li>Receba por e-mail e WhatsApp em poucos minutos.</li>
        </ol>
      </section>

      <section className="card space-y-4">
        <h2 className="font-heading text-2xl font-semibold text-pine">Perguntas frequentes</h2>
        <dl className="space-y-4">
          {FAQS.map((f) => (
            <div key={f.q} className="space-y-1">
              <dt className="text-xl font-bold text-berry">{f.q}</dt>
              <dd className="text-xl">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Link id="final-cta" href={create} className="btn btn-red">Ver minha prévia grátis</Link>
      <StickyCreateButton href={create} label="Ver minha prévia grátis" />
    </div>
  );
}
