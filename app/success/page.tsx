import Link from "next/link";

export default function Page() {
  return (
    <div className="space-y-5 pt-6 text-center">
      <div className="text-6xl" aria-hidden>🎄</div>
      <h1 className="font-heading text-4xl font-semibold text-pine">Thank you!</h1>
      <p className="text-xl">Your payment went through.</p>
      <Link href="/create" className="btn btn-green">Make Another Video</Link>
    </div>
  );
}
