import Link from "next/link";
import ChristmasUrgency from "@/components/ChristmasUrgency";
import ExampleCard from "@/components/ExampleCard";
import StickyCreateButton from "@/components/StickyCreateButton";
import FunnelTracker from "@/components/FunnelTracker";
import { examples } from "@/lib/examples";

const faqs = [
  { q: "How do I get my video?", a: "Delivered to your email in a few minutes, ready to share." },
  { q: "How long does it take?", a: "A few minutes after checkout." },
  { q: "What photo works best?", a: "A clear photo of the people you want in the video. Faces visible works best." },
  { q: "Can I send it to my family?", a: "Yes — forward the email or share the video however you like." },
  { q: "Can I see it before I pay?", a: "Yes — we make a free preview from your photo first. You only pay if you love it." },
  { q: "What if I don't love it?", a: "Money-back guarantee, no questions asked." },
  { q: "Is this a subscription?", a: "No. One payment, one video, nothing else to buy." },
];

export default function Home() {
  const heroExample = examples[0];

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <FunnelTracker event="homepage_view" />

      <section className="space-y-3 text-center">
        <h1 className="font-heading text-[1.75rem] font-semibold leading-tight text-berry sm:text-4xl">
          Turn Your Photo Into a Christmas Video Card
        </h1>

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
              aria-label="Example Christmas video card made from a family photo"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1.5 rounded-xl border-2 border-white bg-white/95 p-1 shadow-md">
              <img
                src={heroExample.photo}
                alt="Original family photo"
                className="h-12 w-12 rounded-lg object-cover"
              />
              <span className="pr-1.5 text-left text-xs font-extrabold leading-tight text-pine">
                From this
                <br />
                photo →
              </span>
            </div>
          </div>
        </div>

        <Link id="hero-cta" href="/create" className="btn btn-red !min-h-[66px] !text-2xl">
          See My Free Preview
        </Link>

        <p className="text-base font-bold leading-snug text-pine sm:text-lg">
          Free preview first — pay only if you love it · Christmas sale: $9.49 one time
        </p>
      </section>

      <section className="space-y-2 text-center">
        <p className="text-lg text-pine">
          Delivered to your email in a few minutes · Secure checkout with Stripe · Your photo is only used to make your video
        </p>
        <p className="text-lg font-bold text-berry">Love it or your money back.</p>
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
          <li>See your free preview first — pay $9.49 only if you love it.</li>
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
        See My Free Preview
      </Link>

      <StickyCreateButton />
    </div>
  );
}
