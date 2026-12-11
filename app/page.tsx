import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import ExampleCard from "@/components/ExampleCard";
import StickyCreateButton from "@/components/StickyCreateButton";
import { examples } from "@/lib/examples";

const faqs = [
  { q: "Can I see it before I pay?", a: "Yes — we make a free preview from your photo first. You only pay if you love it." },
  { q: "How do I get my video?", a: "Delivered to your email in a few minutes, ready to share." },
  { q: "How long does it take?", a: "A few minutes after checkout." },
  { q: "What photo works best?", a: "A clear photo of the people you want in the video. Faces visible works best." },
  { q: "Can I send it to my family?", a: "Yes — forward the email or share the video however you like." },
  { q: "Can I see it before I pay?", a: "Yes — we make a free preview from your photo first. You only pay if you love it." },
  { q: "What if I don't love it?", a: "Money-back guarantee, no questions asked." },
  { q: "Is this a subscription?", a: "No. One payment, one video, nothing else to buy." },
];

export default function Home() {
  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <section className="space-y-4 text-center">
        <h1 className="font-heading text-4xl font-semibold leading-tight text-berry">
          Send The Grandkids A Video Christmas Card!
        </h1>
        <p className="text-xl">Pick a photo. Type a name. We make a short, happy Christmas video you can share with family.</p>
        <p className="font-heading text-2xl font-semibold text-berry">The perfect virtual Christmas card 🎄</p>
        <Link id="hero-cta" href="/create" className="btn btn-red !min-h-[80px] !text-3xl">
          Create My Video
        </Link>
        <p className="font-heading text-2xl font-semibold text-pine">Christmas sale: $9.49 one time</p>
        <p className="text-xl font-bold text-berry">See your free preview first — pay only if you love it</p>
        <p className="text-lg text-pine">Delivered to your email in a few minutes · Secure checkout with Stripe · Your photo is only used to make your video</p>
        <p className="text-lg text-pine">Love it or your money back.</p>
        <ChristmasUrgency />
      </section>

      <section className="space-y-3">
        <h2 className="text-center font-heading text-3xl font-semibold text-pine">See what you get</h2>
        {examples.map((ex) => (
          <ExampleCard key={ex.title} ex={ex} />
        ))}
      </section>

      <section className="card space-y-2">
        <h2 className="font-heading text-2xl font-semibold text-pine">How it works</h2>
        <ol className="list-decimal space-y-1 pl-6 text-xl">
          <li>Choose a photo.</li>
          <li>Type the names.</li>
          <li>Christmas sale: $9.49 one time.</li>
          <li>Receive your video by email in a few minutes.</li>
        </ol>
      </section>

      <section className="card space-y-4">
        <h2 className="font-heading text-2xl font-semibold text-pine">Questions and answers</h2>
        <dl className="space-y-4">
          {faqs.map((f) => (
            <div key={f.q} className="space-y-1">
              <dt className="text-xl font-bold text-berry">{f.q}</dt>
              <dd className="text-xl">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Link id="final-cta" href="/create" className="btn btn-red">
        Create My Video
      </Link>

      <StickyCreateButton />
    </div>
  );
}
