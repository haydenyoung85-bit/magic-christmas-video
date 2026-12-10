import Link from "next/link";

export default function Page() {
  return (
    <div className="space-y-5 pt-6 text-center">
      <div className="text-6xl" aria-hidden>😟</div>
      <h1 className="font-heading text-4xl font-semibold text-berry">Something went wrong</h1>
      <p className="text-xl">Please try again. If it keeps happening, email us and we will help.</p>
      <Link href="/" className="btn btn-red">Back to Home</Link>
    </div>
  );
}
