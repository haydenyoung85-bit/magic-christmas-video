"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getAttrib, sessionId, trackFunnel } from "@/components/FunnelTracker";
import { pixelTrack } from "@/lib/pixel";
import { Closers } from "@/components/Funnel";

type Qr = { png: string; svg: string; data: string; expiresAt: number };

/** iOS Safari + Android Chrome safe copy: Clipboard API first, then a hidden textarea + execCommand. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "0";
    ta.style.opacity = "0";
    ta.style.fontSize = "16px"; // no iOS zoom
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const onlyDigits = (s: string) => s.replace(/\D/g, "");
function maskCpf(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  return d.slice(0, 3) + (d.length > 3 ? "." + d.slice(3, 6) : "") + (d.length > 6 ? "." + d.slice(6, 9) : "") + (d.length > 9 ? "-" + d.slice(9) : "");
}
const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
};

export interface PixInlineProps {
  open: boolean;
  onClose: () => void;
  onCard: () => void;
  previewId: string;
  names: string[];
  message: string;
  product: "video" | "photo";
  bundle: boolean;
  offer: "start" | "default";
  variant: "start" | "default";
  email: string;
  whatsapp: string;
  priceLabel: string;
  iofNote?: string;
  admin?: string;
  /** Demo QR (screenshots/tests only): skips the form and shows this QR. */
  demo?: Qr | null;
  /** Post-payment half-price 2nd video: the paid order that unlocks the 50% price (server re-checks). The bump never sits in this form. */
  secondOf?: string;
  closers?: { deadline: string; guarantee: string };
}

export default function PixInline(p: PixInlineProps) {
  const [step, setStep] = useState<"form" | "qr" | "expired">(p.demo ? "qr" : "form");
  const [payerName, setPayerName] = useState("");
  const [email, setEmail] = useState(p.email);
  const [cpf, setCpf] = useState("");
  const [err, setErr] = useState<{ text: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState<Qr | null>(p.demo ?? null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notYet, setNotYet] = useState(false);
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => setEmail((e) => e || p.email), [p.email]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("mcv:pixPayer");
      if (saved) setPayerName(saved);
    } catch {
      // ignore
    }
  }, []);
  useEffect(() => {
    if (p.open && step === "form") setTimeout(() => firstRef.current?.focus({ preventScroll: true }), 250);
  }, [p.open, step]);

  // Countdown
  useEffect(() => {
    if (step !== "qr") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step]);
  useEffect(() => {
    if (step === "qr" && qr && qr.expiresAt && now > qr.expiresAt) setStep("expired");
  }, [now, qr, step]);

  // Auto-confirm: poll the order every 3 s while the QR is open ("Já paguei" runs the same check at once).
  const checkPaid = useCallback(async (): Promise<boolean> => {
    if (!orderId) return false;
    try {
      const r = await fetch("/api/orders/" + orderId, { cache: "no-store" });
      const d = await r.json();
      if (d && d.paid) {
        window.location.href = "/processing/" + orderId + "?paid=1&lang=pt-br";
        return true;
      }
    } catch {
      // try again
    }
    return false;
  }, [orderId]);
  useEffect(() => {
    if (step !== "qr" || !orderId) return;
    const t = setInterval(() => void checkPaid(), 3000);
    return () => clearInterval(t);
  }, [step, orderId, checkPaid]);

  async function alreadyPaid() {
    if (checking) return;
    setChecking(true);
    setNotYet(false);
    const ok = await checkPaid();
    setChecking(false);
    if (!ok) setNotYet(true);
  }

  if (!p.open) return null;

  async function generate(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy) return;
    if (payerName.trim().split(/\s+/).length < 2) return setErr({ text: "Escreva seu nome completo (nome e sobrenome).", field: "payerName" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setErr({ text: "Confira seu e-mail. Ex.: nome@exemplo.com", field: "email" });
    if (onlyDigits(cpf).length !== 11) return setErr({ text: "Confira seu CPF (11 números).", field: "cpf" });
    setErr(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("previewId", p.previewId);
      p.names.forEach((n) => fd.append("names", n));
      fd.append("message", p.message);
      fd.append("payerName", payerName.trim());
      fd.append("email", email.trim());
      fd.append("cpf", onlyDigits(cpf));
      if (p.whatsapp.trim()) fd.append("whatsapp", p.whatsapp.trim());
      fd.append("product", p.product);
      if (p.bundle) fd.append("bundle", "1");
      fd.append("offer", p.offer);
      if (p.secondOf) fd.append("secondOf", p.secondOf);
      fd.append("variant", p.variant);
      fd.append("attrib", getAttrib());
      const sid = sessionId();
      if (sid) fd.append("sid", sid);
      if (p.admin) fd.append("admin", p.admin);
      const r = await fetch("/api/pix/create", { method: "POST", body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.qr) {
        setErr({ text: d.error || "Não conseguimos gerar o Pix agora. Tente de novo.", field: d.field });
        return;
      }
      try {
        localStorage.setItem("mcv:pixPayer", payerName.trim());
      } catch {
        // ignore
      }
      setQr(d.qr);
      setOrderId(d.orderId);
      setNow(Date.now());
      setStep("qr");
      pixelTrack("AddPaymentInfo", { value: d.amountCents / 100, currency: "BRL", content_name: "Pix inline", language: "pt-br" });
    } catch {
      setErr({ text: "Sem conexão. Confira a internet e tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!qr) return;
    const ok = await copyText(qr.data);
    setCopied(ok);
    if (ok) {
      trackFunnel("pix_copied", "pt-br", orderId ?? undefined);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  const left = qr ? qr.expiresAt - now : 0;
  const fieldCls = (f: string) => "field !min-h-[48px] !text-base " + (err?.field === f ? "!border-berry" : "");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center" role="dialog" aria-modal="true" aria-label="Pagar com Pix" data-testid="pix-inline">
      <div className="max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border-t-4 border-gold bg-cream px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px] sm:border-4">
        <div className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-ink/20" aria-hidden />
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-2xl font-semibold leading-tight text-pine">Pague com Pix 💚</h2>
            <p className="text-base font-bold text-berry">{p.priceLabel}{p.iofNote ? <span className="ml-1 text-sm font-normal text-ink/70">{p.iofNote}</span> : null}</p>
          </div>
          <button type="button" onClick={p.onClose} className="-mr-1 min-h-[44px] min-w-[44px] rounded-full text-3xl leading-none text-ink/60" aria-label="Fechar">×</button>
        </div>

        {step === "form" && (
          <form onSubmit={generate} className="mt-2 space-y-2.5" noValidate>
            <p className="text-sm text-ink/75">O Pix pede só 3 dados do pagador (exigência do banco). Seu CPF vai direto para o processador de pagamento e não fica salvo com a gente.</p>
            <label className="block text-base font-bold">Nome completo
              <input ref={firstRef} name="name" enterKeyHint="next" className={fieldCls("payerName")} autoComplete="name" value={payerName} onChange={(e) => setPayerName(e.target.value)} placeholder="Maria da Silva" data-testid="pix-name" />
            </label>
            <label className="block text-base font-bold">E-mail (o vídeo chega aqui)
              <input name="email" enterKeyHint="next" className={fieldCls("email")} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@exemplo.com" data-testid="pix-email" />
            </label>
            <label className="block text-base font-bold">CPF
              <input name="cpf" enterKeyHint="go" maxLength={14} className={fieldCls("cpf")} inputMode="numeric" autoComplete="off" value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} placeholder="000.000.000-00" data-testid="pix-cpf" />
            </label>
            {err && <p role="alert" className="rounded-xl border-2 border-berry bg-white p-2 text-base font-bold text-berry-dark">{err.text}</p>}
            <button type="submit" disabled={busy} className="btn btn-green !min-h-[56px] !text-xl disabled:opacity-70" data-testid="pix-generate">
              {busy ? "Gerando seu Pix…" : "Gerar QR Code Pix"}
            </button>
            {p.closers ? <Closers deadline={p.closers.deadline} guarantee={p.closers.guarantee} small /> : null}
            <button type="button" onClick={p.onCard} className="mx-auto block min-h-[44px] text-base font-bold text-pine underline underline-offset-4">Prefere pagar no cartão? (Apple Pay · Google Pay)</button>
          </form>
        )}

        {step === "qr" && qr && (
          <div className="mt-2 space-y-3 text-center" data-testid="pix-qr">
            <div className="flex items-center justify-center gap-2 text-base font-bold">
              <span className="rounded-full bg-pine px-3 py-1 text-white">⏳ Expira em <span data-testid="pix-countdown">{mmss(left)}</span></span>
            </div>
            <button type="button" onClick={() => void copy()} className="btn btn-green !min-h-[72px] !text-2xl shadow-lg" data-testid="pix-copy" aria-live="polite">
              {copied ? "Copiado! ✅ Agora cole no app do banco" : "📋 Copiar código Pix (Copia e Cola)"}
            </button>
            <p className="text-sm text-ink/75">No celular, copie o código e cole no app do seu banco.</p>
            <div className="mx-auto w-[190px] rounded-2xl border-4 border-gold bg-white p-2 shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr.png || qr.svg} alt="QR Code Pix" width={170} height={170} className="mx-auto h-[170px] w-[170px]" />
            </div>
            <p className="break-all rounded-xl border-2 border-dashed border-pine/40 bg-white/70 px-2 py-1.5 font-mono text-[11px] leading-snug text-ink/70" data-testid="pix-code">{qr.data.slice(0, 64)}…</p>
            <ol className="space-y-1.5 text-left text-base">
              <li className="flex gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-berry font-extrabold text-white">1</span><span>Abra o app do seu banco</span></li>
              <li className="flex gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-berry font-extrabold text-white">2</span><span>Escolha <b>Pix Copia e Cola</b> (ou leia o QR)</span></li>
              <li className="flex gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-berry font-extrabold text-white">3</span><span>Pague e volte aqui — confirmamos sozinhos ✨</span></li>
            </ol>
            <button type="button" onClick={() => void alreadyPaid()} disabled={checking} className="btn !min-h-[56px] !border-pine !bg-white !text-lg !text-pine disabled:opacity-70" data-testid="pix-paid">
              {checking ? "Verificando…" : "Já paguei — verificar agora"}
            </button>
            {notYet ? <p role="status" className="text-sm font-bold text-berry-dark">Ainda não apareceu. Pode levar alguns segundos — vamos confirmar sozinhos.</p> : null}
            <p className="rounded-xl bg-white/70 px-2 py-1.5 text-[15px] font-bold leading-snug text-pine" data-testid="pix-email-note">Pagou? Seu vídeo também chega por e-mail mesmo se você fechar esta página.</p>
            {p.closers ? <Closers deadline={p.closers.deadline} guarantee={p.closers.guarantee} small /> : null}
            <p className="flex items-center justify-center gap-2 text-sm font-bold text-pine"><span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-pine" aria-hidden />Aguardando pagamento…</p>
            <button type="button" onClick={p.onCard} className="mx-auto block min-h-[44px] text-base font-bold text-pine underline underline-offset-4">Prefere pagar no cartão?</button>
          </div>
        )}

        {step === "expired" && (
          <div className="mt-3 space-y-3 text-center">
            <p className="text-lg font-bold text-berry">Esse código Pix expirou.</p>
            <p className="text-base">Sua prévia continua salva — gere um novo em 1 segundo.</p>
            <button type="button" onClick={() => { setQr(null); setStep("form"); }} className="btn btn-green !min-h-[56px] !text-xl">Gerar um Pix novo</button>
            <button type="button" onClick={p.onCard} className="mx-auto block min-h-[44px] text-base font-bold text-pine underline underline-offset-4">Prefere pagar no cartão?</button>
          </div>
        )}
      </div>
    </div>
  );
}
