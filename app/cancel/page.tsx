import Link from "next/link";

export default function Page() {
  return (
    <div className="space-y-5 pt-6 text-center">
      <div className="text-6xl" aria-hidden>🎁</div>
      <h1 className="font-heading text-4xl font-semibold text-berry">No problem</h1>
      <p className="text-xl">You have not been charged. You can try again whenever you like.</p>
      <Link href="/create" className="btn btn-red">Try Again</Link>
    </div>
  );
}
