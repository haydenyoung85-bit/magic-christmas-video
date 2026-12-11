"use client";

import { useEffect, useRef, useState } from "react";
import { checkPhotoClient, isEmail } from "@/lib/validate";

const MAX_NAMES = 3;
const MAX_MESSAGE = 120;

export default function CreatePage() {
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [names, setNames] = useState<string[]>([""]);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sendToSomeone, setSendToSomeone] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState("");
  const [sample, setSample] = useState(false);

  useEffect(() => {
    // /create?admin=<secret> skips payment (the server checks the secret).
    const q = new URLSearchParams(window.location.search);
    setAdmin(q.get("admin") ?? "");
    setSample(q.get("sample") === "1");
  }, []);

  useEffect(() => {
    if (!photo) return setPreview(null);
    const url = URL.createObjectURL(photo);
    setPreview(url);
    setPreviewFailed(false);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const problem = checkPhotoClient(f);
    if (problem) {
      setPhoto(null);
      setError(problem);
      return;
    }
    setError(null);
    setPhoto(f);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const cleanNames = names.map((n) => n.trim()).filter(Boolean);
    if (!photo) return setError("Please choose a photo first.");
    if (cleanNames.length === 0) return setError("Please type at least one name.");
    if (!isEmail(email.trim())) return setError("Please check your email address. It should look like name@example.com.");
    const recipient = sendToSomeone ? recipientEmail.trim() : "";
    if (sendToSomeone && !isEmail(recipient)) return setError("Please check their email address. It should look like name@example.com.");
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("photo", photo);
      cleanNames.forEach((n) => fd.append("names", n));
      fd.append("message", message.trim());
      fd.append("email", email.trim());
      if (recipient) fd.append("recipientEmail", recipient);
      if (admin) fd.append("admin", admin);
      if (admin && sample) fd.append("sample", "1");
      const res = await fetch("/api/checkout", { method: "POST", body: fd });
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

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <h1 className="font-heading text-3xl font-semibold text-berry">Make Your Video</h1>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-semibold text-pine">1. Your photo</h2>
        {photo && (
          <div className="card text-center">
            {preview && !previewFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Your chosen photo" onError={() => setPreviewFailed(true)} className="mx-auto max-h-64 rounded-xl" />
            ) : (
              <p className="text-xl font-bold">Photo chosen: {photo.name}</p>
            )}
          </div>
        )}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onPick} className="hidden" />
        <input ref={libraryRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={onPick} className="hidden" />
        <button type="button" onClick={() => libraryRef.current?.click()} className="btn btn-green">
          {photo ? "Choose a Different Photo" : "Choose a Photo"}
        </button>
        <button type="button" onClick={() => cameraRef.current?.click()} className="btn btn-light">
          Take a Photo Now
        </button>
        <p className="text-lg">JPG, PNG, HEIC or WebP. Up to 10 MB.</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-semibold text-pine">2. Who is it for?</h2>
        {names.map((n, i) => (
          <div key={i}>
            <label htmlFor={`name-${i}`} className="mb-1 block text-xl font-bold">
              Name {names.length > 1 ? i + 1 : ""}
            </label>
            <input
              id={`name-${i}`}
              className="field"
              value={n}
              maxLength={30}
              autoComplete="off"
              onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
            />
          </div>
        ))}
        {names.length < MAX_NAMES && (
          <button type="button" onClick={() => setNames([...names, ""])} className="btn btn-light">
            Add Another Name
          </button>
        )}
        <div>
          <label htmlFor="message" className="mb-1 block text-xl font-bold">
            A short message (optional)
          </label>
          <input
            id="message"
            className="field"
            value={message}
            maxLength={MAX_MESSAGE}
            placeholder="Merry Christmas! We love you."
            onChange={(e) => setMessage(e.target.value)}
          />
          <p className="mt-1 text-lg">{message.length} of {MAX_MESSAGE} letters</p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-semibold text-pine">3. Where should we send it?</h2>
        <label htmlFor="email" className="block text-xl font-bold">Your email</label>
        <input id="email" type="email" inputMode="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="send-to-someone" className="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl border-2 border-pine bg-white px-4 py-3 text-xl font-bold">
          <input
            id="send-to-someone"
            type="checkbox"
            className="h-7 w-7 shrink-0 accent-pine"
            checked={sendToSomeone}
            onChange={(e) => setSendToSomeone(e.target.checked)}
          />
          Send this video directly to someone
        </label>
        {sendToSomeone && (
          <div>
            <label htmlFor="recipient-email" className="mb-1 block text-xl font-bold">Their email</label>
            <input
              id="recipient-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              className="field"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
            />
            <p className="mt-1 text-lg">We will email the finished video to them and to you.</p>
          </div>
        )}
      </section>

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-berry bg-white p-4 text-xl font-bold text-berry-dark">
          {error}
        </div>
      )}

      <button type="submit" disabled={busy} className="btn btn-red !min-h-[80px] !text-3xl disabled:opacity-70">
        {busy ? "One moment..." : "Continue"}
      </button>
      <p className="text-center text-lg">Next you will pay <span className="line-through opacity-60">$14.99</span> $9.49 on a safe Stripe page.</p>
    </form>
  );
}
