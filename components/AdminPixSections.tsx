import { FUNNEL_LABELS, FUNNEL_SHORT, type DayCounts, type FunnelEvent, type Matrix, type VariantCounts } from "@/lib/funnel";
import { DEVICES, VARIANTS, type Device } from "@/lib/device";
import { LOCALES, money } from "@/lib/locale";
import type { PixListRow } from "@/lib/pix";
import { prettyWhatsapp, waLink } from "@/lib/whatsapp";

type M = { matrix: Matrix; variants: VariantCounts; devices: Record<Device, DayCounts> };
const MATRIX_EVENTS: FunnelEvent[] = ["create_view", "photo_uploaded", "preview_requested", "preview_shown", "checkout_started", "pix_qr_shown", "pix_copied", "pix_paid", "payment_completed"];
const LANG_LABEL = { en: "EN", es: "ES", "pt-br": "PT-BR", de: "DE" } as const;
const DEV_LABEL = { android: "Android", ios: "iOS", desktop: "Desktop" } as const;
const head = (e: FunnelEvent) => FUNNEL_SHORT[e] ?? (e === "create_view" ? "create view" : FUNNEL_LABELS[e]);
const fmtTime = (ts: number) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(ts));

function Cell({ a, b }: { a: number; b: number }) {
  return <td className="whitespace-nowrap px-1.5 py-1.5 text-right"><b>{a}</b> <span className="text-ink/50">/ {b}</span></td>;
}

export function LangDeviceSection({ today, week }: { today: M; week: M }) {
  const rows = LOCALES.flatMap((l) => DEVICES.map((d) => ({ key: l + d, label: LANG_LABEL[l] + " · " + DEV_LABEL[d], t: today.matrix[l][d], w: week.matrix[l][d] }))).filter((r) => MATRIX_EVENTS.some((e) => r.w[e] > 0));
  return (
    <section className="card !p-4 space-y-2" data-testid="lang-device">
      <h2 className="font-heading text-xl font-semibold text-pine">Language × Device funnel</h2>
      <p className="text-sm text-ink/70">Each cell: <b>today</b> / last 7 days (Central). Device + variant tags start with this update; older events only show in the totals above.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b-2 border-gold">
              <th className="whitespace-nowrap py-2 pr-2">Lang · device</th>
              {MATRIX_EVENTS.map((e) => <th key={e} className="whitespace-nowrap px-1.5 py-2 text-right">{head(e)}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={MATRIX_EVENTS.length + 1} className="py-2 text-ink/60">No device-tagged events yet.</td></tr>
            ) : rows.map((r) => (
              <tr key={r.key} className="border-b border-gold/40">
                <td className="whitespace-nowrap py-1.5 pr-2 font-bold">{r.label}</td>
                {MATRIX_EVENTS.map((e) => <Cell key={e} a={r.t[e]} b={r.w[e]} />)}
              </tr>
            ))}
            {DEVICES.map((d) => (
              <tr key={"all" + d} className="border-b border-gold/40 bg-gold/10">
                <td className="whitespace-nowrap py-1.5 pr-2 font-bold">All · {DEV_LABEL[d]}</td>
                {MATRIX_EVENTS.map((e) => <Cell key={e} a={today.devices[d][e]} b={week.devices[d][e]} />)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="pt-2 font-bold text-berry">Variant: /pt-br/start vs default pages</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b-2 border-gold"><th className="py-2 pr-2">Variant</th>{MATRIX_EVENTS.map((e) => <th key={e} className="whitespace-nowrap px-1.5 py-2 text-right">{head(e)}</th>)}</tr></thead>
          <tbody>
            {VARIANTS.map((v) => (
              <tr key={v} className="border-b border-gold/40">
                <td className="whitespace-nowrap py-1.5 pr-2 font-bold">{v === "start" ? "/pt-br/start" : "default"}</td>
                {MATRIX_EVENTS.map((e) => <Cell key={e} a={today.variants[v][e]} b={week.variants[v][e]} />)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function PixAbandonedSection({ pending, abandoned, base }: { pending: PixListRow[]; abandoned: PixListRow[]; base: string }) {
  const rows = [...pending.map((r) => ({ ...r, kind: "aguardando" })), ...abandoned.map((r) => ({ ...r, kind: "abandonado" }))];
  const msg = (r: PixListRow) =>
    "Oi! Aqui é do Vídeo Mágico de Natal 🎄 Vi que o Pix do vídeo de " + (r.names || "vocês") + " não foi concluído. Sua prévia continua salva — é só gerar um Pix novo aqui: " + base + "/pt-br/" + (r.variant === "start" ? "start" : "create") + "?resume=" + r.id;
  return (
    <section className="card !p-4 space-y-2" data-testid="pix-abandoned">
      <h2 className="font-heading text-xl font-semibold text-pine">Pix inline · aguardando &amp; abandonados</h2>
      <p className="text-sm text-ink/70">Aguardando = QR aberto agora ({pending.length}). Abandonado = Pix expirou sem pagamento ({abandoned.length}); o e-mail de recuperação sai 1× quando há e-mail. O botão abre o WhatsApp do cliente com a mensagem pronta.</p>
      {rows.length === 0 ? (
        <p className="text-sm text-ink/70">Nenhum Pix pendente ou abandonado.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b-2 border-gold"><th className="py-2 pr-2">Quando</th><th className="py-2 pr-2">Nomes</th><th className="py-2 pr-2">Valor</th><th className="py-2 pr-2">Estado</th><th className="py-2 pr-2">E-mail</th><th className="py-2" /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.kind + r.id} className="border-b border-gold/40">
                  <td className="whitespace-nowrap py-1.5 pr-2">{fmtTime(r.createdAt)} <span className="text-ink/50">· {r.device || "?"}{r.variant === "start" ? " · start" : ""}</span></td>
                  <td className="py-1.5 pr-2">{r.names || "—"}</td>
                  <td className="whitespace-nowrap py-1.5 pr-2">{money(r.cents, "brl")}</td>
                  <td className="py-1.5 pr-2">{r.status !== "awaiting_payment" ? "pago ✓" : r.kind}{r.recovered ? " · e-mail enviado" : ""}</td>
                  <td className="break-all py-1.5 pr-2">{r.email || "—"}</td>
                  <td className="whitespace-nowrap py-1.5 text-right">
                    {r.whatsapp && r.status === "awaiting_payment" ? (
                      <a href={waLink(r.whatsapp, msg(r))} target="_blank" rel="noopener noreferrer" className="inline-block rounded-xl bg-[#1F8F4A] px-3 py-1.5 font-bold text-white">WhatsApp {prettyWhatsapp(r.whatsapp)}</a>
                    ) : <span className="text-ink/40">sem WhatsApp</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
