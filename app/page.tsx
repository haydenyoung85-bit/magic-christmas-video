import Link from "next/link";
import ExampleCard from "@/components/ExampleCard";
import { examples } from "@/lib/examples";

export default function Home() {
  return (
    <div className="space-y-6">
      <section className="space-y-4 text-center">
        <h1 className="font-heading text-4xl font-semibold leading-tight text-berry">
          Send The Grandkids A Video Christmas Card!
        </h1>
        <p className="text-xl">Pick a photo. Type a name. We make a short, happy Christmas video you can share with family.</p>
        <p className="font-heading text-2xl font-semibold text-berry">The perfect virtual Christmas card 🎄</p>
        <Link href="/create" className="btn btn-red !min-h-[80px] !text-3xl">
          Create My Video
        </Link>
        <p className="font-heading text-2xl font-semibold text-pine"><span className="line-through opacity-60">$14.99</span> $9.49 · one time</p>
        <p className="text-lg text-pine">Delivered to your email in a few minutes · Secure checkout with Stripe · Your photo is only used to make your video</p>
        <p className="text-lg text-pine">Love it or your money back.</p>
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
          <li>Pay <span className="line-through opacity-60">$14.99</span> $9.49 one time.</li>
          <li>Receive your video by email in a few minutes.</li>
        </ol>
      </section>

      <Link href="/create" className="btn btn-red">
        Create My Video
      </Link>
    </div>
  );
}
