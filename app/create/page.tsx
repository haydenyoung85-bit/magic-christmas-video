"use client";

import { useEffect, useRef, useState } from "react";
import { checkPhotoClient, isEmail } from "@/lib/validate";
import FunnelTracker, { trackFunnel } from "@/components/FunnelTracker";

const MAX_NAMES = 3;
const MAX_MESSAGE = 120;
const STORE_KEY = "mcv:lastPreview";

type SavedPreview = { previewId: string; previewUrl: string; names: string; email: string };

/** Shrink the photo on the phone before upload (max 1024 px, JPEG). Falls back to the original file. */
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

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
  // Free preview step
  const [cartoon, setCartoon] = useState<SavedPreview | null>(null);
  const [makingPreview, setMakingPreview] = useState(false);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);

  useEffect(() => {
    // /create?admin=<secret> skips payment (the server checks the secret).
    const q = new URLSearchParams(window.location.search);
    setAdmin(q.get("admin") ?? "");
    setSample(q.get("sample") === "1");
    // Refreshing the page brings back the preview we already made, without making it again.
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null") as SavedPreview | null;
      if (saved?.previewId && saved.previewUrl) {
        setCartoon(saved);
        if (saved.names) setNames(saved.names.split(" | ").slice(0, MAX_NAMES));
        if (saved.email) setEmail(saved.email);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!photo) return setPreview(null);
    const url = URL.createObjectURL(photo);
    setPreview(url);
    setPreviewFailed(false);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function clearCartoon() {
    setCartoon(null);
    setFallbackNote(null);
    try {
      sessionStorage.removeItem(STORE_KEY);
    } catch {
      // ignore
    }
  }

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
    clearCartoon();
    trackFunnel("photo_uploaded");
  }

  function checkDetails(needPhoto: boolean): string[] | null {
    const cleanNames = names.map((n) => n.trim()).filter(Boolean);
    if (needPhoto && !photo && !cartoon) {
      setError("Please choose a photo first.");
      return null;
    }
    if (cleanNames.length === 0) {
      setError("Please type at least one name.");
      return null;
    }
    if (!isEmail(email.trim())) {
      setError("Please check your email address. It should look like name@example.com.");
      return null;
    }
    const recipient = sendToSomeone ? recipientEmail.trim() : "";
    if (sendToSomeone && !isEmail(recipient)) {
      setError("Please check their email address. It should look like name@example.com.");
      return null;
    }
    setError(null);
    return cleanNames;
  }

  async function makePreview() {
    if (busy || makingPreview) return;
    const cleanNames = checkDetails(true);
    if (!cleanNames || !photo) return;
    setMakingPreview(true);
    setFallbackNote(null);
    try {
      const small = await shrinkPhoto(photo);
      const fd = new FormData();
      fd.append("photo", small, "photo.jpg");
      cleanNames.forEach((n) => fd.append("names", n));
      fd.append("email", email.trim());
      if (admin) fd.append("admin", admin);
      if (admin && sample) fd.append("sample", "1");
      const res = await fetch("/api/preview", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.previewId && data.previewUrl) {
        const saved: SavedPreview = {
          previewId: data.previewId,
          previewUrl: data.previewUrl,
          names: cleanNames.join(" | "),
          email: email.trim(),
        };
        setCartoon(saved);
        try {
          sessionStorage.setItem(STORE_KEY, JSON.stringify(saved));
        } catch {
          // ignore
        }
      } else if (data.fallbackCheckout) {
        setFallbackNote(data.error || "We could not make your preview right now. You can still make your full video now.");
      } else {
        setError(data.error || "Something went wrong. Please try again.");
      }
    } catch {
      setFallbackNote("We could not make your preview right now. You can still make your full video now.");
    } finally {
      setMakingPreview(false);
    }
  }

  async function goToCheckout() {
    if (busy || makingPreview) return;
    const cleanNames = checkDetails(false);
    if (!cleanNames) return;
    if (!photo && !cartoon) return setError("Please choose a photo first.");
    const recipient = sendToSomeone ? recipientEmail.trim() : "";
    setBusy(true);
    try {
      const fd = new FormData();
      if (photo) fd.append("photo", photo);
      if (cartoon) fd.append("previewId", cartoon.previewId);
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

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (cartoon || fallbackNote) void goToCheckout();
    else void makePreview();
  }

  const showForm = !cartoon;

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FunnelTracker event="create_view" />
      <h1 className="font-heading text-3xl font-semibold text-berry">Make Your Video</h1>

      {cartoon && (
        <section className="space-y-4">
          <h2 className="text-center font-heading text-2xl font-semibold text-pine">Here is your free preview!</h2>
          <div className="card text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cartoon.previewUrl}
              alt="Your free storybook Christmas preview"
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              onLoad={() => trackFunnel("preview_shown")}
              onError={() => {
                clearCartoon();
                setFallbackNote("We could not show your preview. You can still make your full video now.");
              }}
              className="mx-auto max-h-[70vh] w-auto select-none rounded-xl"
              style={{ WebkitTouchCallout: "none" }}
            />
          </div>
          <button type="button" onClick={() => void goToCheckout()} disabled={busy} className="btn btn-red !min-h-[80px] !text-2xl disabled:opacity-70">
            {busy ? "One moment..." : "Love it? Get the full video — Christmas sale: $9.49"}
          </button>
          <p className="text-center text-lg">Next you will pay on a safe Stripe page. Love it or your money back.</p>
          <button type="button" onClick={clearCartoon} className="btn btn-light">
            Change my photo or names
          </button>
        </section>
      )}

      {showForm && (
        <>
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
        </>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-berry bg-white p-4 text-xl font-bold text-berry-dark">
          {error}
        </div>
      )}

      {showForm && makingPreview && (
        <div role="status" className="card text-center text-xl font-bold text-pine">
          Painting your storybook Christmas preview... about 10 seconds
        </div>
      )}

      {showForm && fallbackNote && (
        <div className="space-y-3">
          <div role="status" className="rounded-2xl border-2 border-pine bg-white p-4 text-xl">
            {fallbackNote}
          </div>
          <button type="button" onClick={() => void goToCheckout()} disabled={busy} className="btn btn-red !min-h-[80px] !text-2xl disabled:opacity-70">
            {busy ? "One moment..." : "Continue to checkout — Christmas sale: $9.49"}
          </button>
        </div>
      )}

      {showForm && !fallbackNote && (
        <>
          <button type="submit" disabled={busy || makingPreview} className="btn btn-red !min-h-[80px] !text-3xl disabled:opacity-70">
            {makingPreview ? "Painting..." : "See My Free Preview"}
          </button>
          <p className="text-center text-lg">See your free preview first — pay only if you love it.</p>
          <button type="button" onClick={() => void goToCheckout()} disabled={busy || makingPreview} className="mx-auto block text-lg underline">
            Skip preview and go straight to checkout
          </button>
        </>
      )}
      {showForm && <p className="text-center text-lg">Christmas sale: $9.49 one time.</p>}
    </form>
  );
}
