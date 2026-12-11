"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Snow from "@/components/Snow";

type Status = "previewing" | "preview_ready" | "awaiting_payment" | "paid" | "processing" | "ready" | "failed" | "missing";

export default function PreviewPage({ params }: { params: { orderId: string } }) {
  const [status, setStatus] = useState<Status>("previewing");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const res = await fetch(`/api/orders/${params.orderId}`, { cache: "no-store" });
        if (res.status === 404) {
          if (!stop) setStatus("missing");
          return;
        }
        const data = await res.json();
        if (stop) return;
        setStatus(data.status);
        if (data.previewUrl) setPreviewUrl(data.previewUrl);
        if (data.status === "preview_ready" || data.status === "failed" || data.status === "ready") return;
      } catch {
        /* keep trying */
      }
      timer = setTimeout(poll, 5000);
    }
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [params.orderId]);

  async function unlock() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const admin = new URLSearchParams(window.location.search).get("admin") ?? undefined;
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: params.orderId, admin }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error || "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("We could not connect. Please check your internet and try again.");
      setBusy(false);
    }
  }

  function toggleSound() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted && v.paused) v.play().catch(() => {});
  }

  if (status === "ready") {
    return (
      <div className="space-y-5 pt-4 text-center">
        <div className="text-6xl" aria-hidden>🎁</div>
        <h1 className="font-heading text-4xl font-semibold text-pine">Your video is ready!</h1>
        <Link href={`/processing/${params.orderId}?paid=1`} className="btn btn-red !min-h-[80px] !text-3xl">
          Get My Video
        </Link>
      </div>
    );
  }

  if (status === "failed" || status === "missing") {
    return (
      <div className="space-y-5 pt-4 text-center">
        <h1 className="font-heading text-3xl font-semibold text-berry">
          {status === "failed" ? "Sorry, something went wrong" : "We could not find your preview"}
        </h1>
        <p className="text-xl">
          {status === "failed"
            ? <>You have not been charged. Please try again{support ? <> or email us at <strong>{support}</strong></> : ""}.</>
            : "Please make a new preview."}
        </p>
        <Link href="/create" className="btn btn-red">Make Another Preview</Link>
      </div>
    );
  }

  if (status === "preview_ready" && previewUrl) {
    return (
      <div className="space-y-5 pt-2 text-center">
        <h1 className="font-heading text-3xl font-semibold text-berry">Your free preview is ready!</h1>
        <div className="card !p-3">
          <video
            ref={videoRef}
            src={previewUrl}
            className="mx-auto max-h-[70vh] w-full rounded-2xl bg-black"
            autoPlay
            loop
            muted
            playsInline
            controls
            controlsList="nodownload noremoteplayback"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          />
          <button type="button" onClick={toggleSound} className="btn btn-light mt-3">
            {muted ? "🔊 Turn Sound On" : "🔇 Turn Sound Off"}
          </button>
        </div>
        <p className="text-xl">Love it? Get the full HD video with no watermark, and we will email you the download.</p>
        {error && (
          <div role="alert" className="rounded-2xl border-2 border-berry bg-white p-4 text-xl font-bold text-berry-dark">
            {error}
          </div>
        )}
        <button type="button" onClick={unlock} disabled={busy} className="btn btn-red !min-h-[80px] !text-2xl disabled:opacity-70">
          {busy ? "One moment..." : "Unlock Watermark-Free Video — $14.99"}
        </button>
        <p className="text-lg">Safe payment on a Stripe page. One payment, no subscription.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-4 text-center">
      <Snow />
      <div className="text-7xl" aria-hidden><span className="gift">🎁</span></div>
      <h1 className="font-heading text-3xl font-semibold text-pine">Making your free preview...</h1>
      <p className="text-xl">This usually takes 2 to 5 minutes. Please keep this page open. It is free and you only pay if you love it.</p>
    </div>
  );
}
