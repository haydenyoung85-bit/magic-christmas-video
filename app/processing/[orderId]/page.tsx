"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Snow from "@/components/Snow";

type Status = "awaiting_payment" | "paid" | "processing" | "ready" | "failed" | "missing";

export default function Processing({ params }: { params: { orderId: string } }) {
  const [status, setStatus] = useState<Status>("awaiting_payment");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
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
        if (data.downloadUrl) setDownloadUrl(data.downloadUrl);
        if (data.status === "ready" || data.status === "failed") return;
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

  if (status === "ready" && downloadUrl) {
    return (
      <div className="space-y-5 pt-4 text-center">
        <div className="text-6xl" aria-hidden>🎁</div>
        <h1 className="font-heading text-4xl font-semibold text-pine">Your video is ready!</h1>
        <a href={downloadUrl} download="magic-christmas-video.mp4" className="btn btn-red !min-h-[80px] !text-3xl">
          Download My Video
        </a>
        <p className="text-xl font-bold">We also emailed it to you.</p>
      </div>
    );
  }

  if (status === "failed" || status === "missing") {
    return (
      <div className="space-y-5 pt-4 text-center">
        <h1 className="font-heading text-3xl font-semibold text-berry">
          {status === "failed" ? "Sorry, something went wrong" : "We could not find your order"}
        </h1>
        <p className="text-xl">
          Please email us{support ? <> at <strong>{support}</strong></> : ""} and we will fix it or give your money back.
          Keep this web page address handy so we can find your order.
        </p>
        <Link href="/" className="btn btn-green">Back to Home</Link>
      </div>
    );
  }

  const waiting = status === "awaiting_payment" || status === "paid";
  return (
    <div className="space-y-5 pt-4 text-center">
      <Snow />
      <div className="text-7xl" aria-hidden><span className="gift">🎁</span></div>
      <h1 className="font-heading text-3xl font-semibold text-pine">
        {status === "awaiting_payment" ? "Waiting for your payment..." : status === "paid" ? "Payment received!" : "Making your video..."}
      </h1>
      <p className="text-xl">
        {status === "awaiting_payment" ? "Once you have paid, this page updates by itself. We will also email you the video." : status === "paid" ? "This only takes a moment." : "This usually takes 2 to 5 minutes. Please keep this page open. We will also email you."}
      </p>
    </div>
  );
}
