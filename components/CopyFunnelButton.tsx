"use client";

import { useState } from "react";

export function CopyFunnelButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      className="rounded-xl bg-pine px-4 py-2 font-bold text-white shadow-sm hover:opacity-95"
    >
      {copied ? "Copied!" : "Copy summary"}
    </button>
  );
}
