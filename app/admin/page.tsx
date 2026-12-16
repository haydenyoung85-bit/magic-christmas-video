import type { Metadata } from "next";
import { cookies } from "next/headers";
import { isAdminPassword } from "@/lib/admin";
import { CopyFunnelButton } from "@/components/CopyFunnelButton";
import {
  FUNNEL_EVENTS,
  FUNNEL_LABELS,
  getFunnelDays,
  getFunnelLangDay,
  getFunnelMatrix,
  getUploadDiag,
  topReasons,
  UPLOAD_FAIL_REASONS,
  getRecentFunnelEvents,
  lastChicagoDates,
  type FunnelEvent,
} from "@/lib/funnel";
import { getRevenue } from "@/lib/revenue";
import { money } from "@/lib/locale";
import { CopyButton } from "@/components/CopyButton";
import { AD_REPLIES } from "@/lib/ptbr-replies";
import { prettyWhatsapp, waLink, waMessage } from "@/lib/whatsapp";
import { siteUrl } from "@/lib/env";
import AdminConfigEditor from "@/components/AdminConfigEditor";
import { LangDeviceSection, PixAbandonedSection } from "@/components/AdminPixSections";
import { listPix, maybeSweepPix, PIX_ABANDONED, PIX_PENDING } from "@/lib/pix";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Funnel admin · Magic Christmas Video",
  robots: { index: false, follow: false },
};

const fmtTime = (ts: number) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(ts));

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 1000) / 10}%` : "—");

function Login({ error }: { error: boolean }) {
  return (
    <div className="mx-auto max-w-sm space-y-4 text-base">
      <h1 className="font-heading text-2xl font-semibold text-berry">Admin</h1>
      {error && (
        <p role="alert" className="rounded-xl border-2 border-berry bg-white p-3 font-bold text-berry-dark">
          Wrong password.
        </p>
      )}
      <form method="POST" action="/api/admin/auth" className="space-y-3">
        <label htmlFor="password" className="block font-bold">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field !min-h-[48px] !text-base" />
        <button type="submit" className="btn btn-green !min-h-[48px] !text-lg">
          Sign in
        </button>
      </form>
    </div>
  );
}

export default async function AdminPage({ searchParams }: { searchParams?: { key?: string | string[]; error?: string } }) {
  const key = typeof searchParams?.key === "string" ? searchParams.key : null;
  const cookie = cookies().get("mcv_admin")?.value ?? null;
  const authed = (key !== null && isAdminPassword(key)) || (cookie !== null && isAdminPassword(cookie));
  if (!authed) return <Login error={searchParams?.error === "1"} />;

  const dates = lastChicagoDates(7);
  await maybeSweepPix();
  const [upToday, up7] = await Promise.all([getUploadDiag([dates[0]]), getUploadDiag(dates)]);
  const [days, recent, langToday, revenue, mToday, m7, pixPending, pixAbandoned] = await Promise.all([
    getFunnelDays(dates), getRecentFunnelEvents(50), getFunnelLangDay(dates[0]), getRevenue(dates[0]),
    getFunnelMatrix([dates[0]]), getFunnelMatrix(dates), listPix(PIX_PENDING, 20).catch(() => []), listPix(PIX_ABANDONED, 40).catch(() => []),
  ]);
  const dv = mToday.devices;
  const vr = mToday.variants;
  const today = days[dates[0]];
  const copySummary = [
    `Magic Christmas Video Funnel (${dates[0]}, Central Time)`,
    `- Homepage views: ${today.homepage_view}`,
    `- Create page views: ${today.create_view} (${pct(today.create_view, today.homepage_view)} of homepage)`,
    `- Photo uploaded: ${today.photo_uploaded} (${pct(today.photo_uploaded, today.create_view)} of create page)`,
    `- Preview requested: ${today.preview_requested} (${pct(today.preview_requested, today.photo_uploaded)} of uploads)`,
    `- Preview shown: ${today.preview_shown}`,
    `- Checkout started: ${today.checkout_started} (${pct(today.checkout_started, today.preview_requested)} of previews)`,
    `- Payment completed: ${today.payment_completed} (${pct(today.payment_completed, today.checkout_started)} of checkouts)`,
    `- Revenue today: ${money(revenue.today.usdCents, "usd")} USD (EN+ES) · ${money(revenue.today.brlCents, "brl")} BRL (PT-BR, kept separate)`,
    `- By device today (Android / iOS / Desktop): previews ${dv.android.preview_requested} / ${dv.ios.preview_requested} / ${dv.desktop.preview_requested}, checkouts ${dv.android.checkout_started} / ${dv.ios.checkout_started} / ${dv.desktop.checkout_started}, sales ${dv.android.payment_completed} / ${dv.ios.payment_completed} / ${dv.desktop.payment_completed}`,
    `- /pt-br/start vs default today: previews ${vr.start.preview_requested} vs ${vr.default.preview_requested}, Pix QR ${vr.start.pix_qr_shown} vs ${vr.default.pix_qr_shown}, sales ${vr.start.payment_completed} vs ${vr.default.payment_completed}`,
    `- Inline Pix today: QR shown ${today.pix_qr_shown}, code copied ${today.pix_copied}, paid ${today.pix_paid}`,
    `- Uploads today (Android / iOS / Desktop): start ${upToday.devices.android.upload_start} / ${upToday.devices.ios.upload_start} / ${upToday.devices.desktop.upload_start}, success ${upToday.devices.android.upload_success} / ${upToday.devices.ios.upload_success} / ${upToday.devices.desktop.upload_success}, fail ${upToday.devices.android.upload_fail} / ${upToday.devices.ios.upload_fail} / ${upToday.devices.desktop.upload_fail}, sample tried ${upToday.devices.android.sample_used} / ${upToday.devices.ios.sample_used} / ${upToday.devices.desktop.sample_used}`,
    `- Upload fail reasons today: Android ${topReasons(upToday.devices.android.reasons)} · iOS ${topReasons(upToday.devices.ios.reasons)} · Desktop ${topReasons(upToday.devices.desktop.reasons)}`,
    `- Uploads last 7 days (Android / iOS / Desktop): start ${up7.devices.android.upload_start} / ${up7.devices.ios.upload_start} / ${up7.devices.desktop.upload_start}, success ${up7.devices.android.upload_success} / ${up7.devices.ios.upload_success} / ${up7.devices.desktop.upload_success}, fail ${up7.devices.android.upload_fail} / ${up7.devices.ios.upload_fail} / ${up7.devices.desktop.upload_fail}, sample tried ${up7.devices.android.sample_used} / ${up7.devices.ios.sample_used} / ${up7.devices.desktop.sample_used}; top fail reasons 7d: ${topReasons(up7.reasons)}`,
    `- By language (EN / ES / PT-BR): previews ${langToday.en.preview_requested} / ${langToday.es.preview_requested} / ${langToday["pt-br"].preview_requested}, checkouts ${langToday.en.checkout_started} / ${langToday.es.checkout_started} / ${langToday["pt-br"].checkout_started}, sales ${langToday.en.payment_completed} / ${langToday.es.payment_completed} / ${langToday["pt-br"].payment_completed}`,
  ].join("\n");

  const highlights: { label: string; event: FunnelEvent }[] = [
    { label: "Previews requested today", event: "preview_requested" },
    { label: "Checkouts started today", event: "checkout_started" },
    { label: "Sales today", event: "payment_completed" },
  ];

  return (
    <div className="relative left-1/2 w-screen max-w-[1100px] -translate-x-1/2 space-y-6 px-4 text-base">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-berry">Funnel dashboard</h1>
          <p className="text-sm text-ink/70">
            Today: {dates[0]} (Central time). Counts are events, not unique people.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CopyFunnelButton text={copySummary} />
          <form method="POST" action="/api/admin/auth">
            <input type="hidden" name="action" value="logout" />
            <button type="submit" className="rounded-xl border-2 border-pine bg-white px-4 py-2 font-bold text-pine">
              Sign out
            </button>
          </form>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-sm font-bold">
        <a href={"/api/admin/export?type=orders" + (key ? "&key=" + encodeURIComponent(key) : "")} className="rounded-xl border-2 border-pine bg-white px-3 py-1.5 text-pine">⬇ Orders CSV</a>
        <a href={"/api/admin/export?type=emails" + (key ? "&key=" + encodeURIComponent(key) : "")} className="rounded-xl border-2 border-pine bg-white px-3 py-1.5 text-pine">⬇ Emails CSV</a>
      </div>

      <AdminConfigEditor />

      <section className="card !p-4" data-testid="upload-diag">
        <h2 className="font-heading text-xl font-semibold text-pine">Upload diagnostics by device (Today &amp; 7d)</h2>
        <p className="text-sm text-ink/70">Start = file picked · Success = photo ready after HEIC/compress · Fail = reason bucket · Sample = &ldquo;Testar com foto de exemplo&rdquo;.</p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-pine/30">
                <th className="py-1 pr-2">Device</th>
                <th className="py-1 pr-2">Start (today / 7d)</th>
                <th className="py-1 pr-2">Success</th>
                <th className="py-1 pr-2">Fail</th>
                <th className="py-1 pr-2">Sample</th>
                <th className="py-1 pr-2">Top fail reasons (today · 7d)</th>
              </tr>
            </thead>
            <tbody>
              {(["android", "ios", "desktop"] as const).map((d) => (
                <tr key={d} className="border-b border-pine/10">
                  <td className="py-1 pr-2 font-bold">{d === "ios" ? "iOS" : d === "android" ? "Android" : "Desktop"}</td>
                  <td className="py-1 pr-2">{upToday.devices[d].upload_start} / {up7.devices[d].upload_start}</td>
                  <td className="py-1 pr-2">{upToday.devices[d].upload_success} / {up7.devices[d].upload_success}</td>
                  <td className="py-1 pr-2">{upToday.devices[d].upload_fail} / {up7.devices[d].upload_fail}</td>
                  <td className="py-1 pr-2">{upToday.devices[d].sample_used} / {up7.devices[d].sample_used}</td>
                  <td className="py-1 pr-2">{topReasons(upToday.devices[d].reasons)} · {topReasons(up7.devices[d].reasons)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm">All fail reasons, 7d: {UPLOAD_FAIL_REASONS.map((r) => r + " " + up7.reasons[r]).join(" · ")}</p>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {highlights.map((h) => (
          <div key={h.event} className="card !p-4 text-center">
            <p className="font-bold text-pine">{h.label}</p>
            <p className="font-heading text-4xl font-semibold text-berry">{today[h.event]}</p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card !p-4 text-center">
          <p className="font-bold text-pine">Revenue today · USD (EN + ES)</p>
          <p className="font-heading text-3xl font-semibold text-berry">{money(revenue.today.usdCents, "usd")}</p>
          <p className="text-sm text-ink/70">All stored orders: {money(revenue.all.usdCents, "usd")} · {revenue.all.orders.en + revenue.all.orders.es} paid</p>
        </div>
        <div className="card !p-4 text-center">
          <p className="font-bold text-pine">Revenue today · R$ BRL (PT-BR)</p>
          <p className="font-heading text-3xl font-semibold text-berry">{money(revenue.today.brlCents, "brl")}</p>
          <p className="text-sm text-ink/70">All stored orders: {money(revenue.all.brlCents, "brl")} · {revenue.all.orders["pt-br"]} paid ({revenue.all.pixOrders} Pix 10% OFF) · Stripe amount_total · never added to USD</p>
        </div>
        <div className="card !p-4 text-center" data-testid="revenue-eur">
          <p className="font-bold text-pine">Revenue today · € EUR (DE)</p>
          <p className="font-heading text-3xl font-semibold text-berry">{money(revenue.today.eurCents, "eur")}</p>
          <p className="text-sm text-ink/70">All stored orders: {money(revenue.all.eurCents, "eur")} · {revenue.all.orders.de} paid · Stripe amount_total · never added to USD</p>
        </div>
      </section>

      <section className="card !p-4 space-y-2">
        <h2 className="font-heading text-xl font-semibold text-pine">Today&apos;s funnel</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm sm:text-base">
            <thead>
              <tr className="border-b-2 border-gold">
                <th className="py-2 pr-2">Step</th>
                <th className="py-2 pr-2 text-right">Count</th>
                <th className="py-2 pr-2 text-right">From previous step</th>
                <th className="py-2 text-right">From homepage</th>
              </tr>
            </thead>
            <tbody>
              {FUNNEL_EVENTS.map((e, i) => {
                const prev = i > 0 ? today[FUNNEL_EVENTS[i - 1]] : null;
                return (
                  <tr key={e} className="border-b border-gold/40">
                    <td className="py-2 pr-2">
                      {i + 1}. {FUNNEL_LABELS[e]}
                    </td>
                    <td className="py-2 pr-2 text-right font-bold">{today[e]}</td>
                    <td className="py-2 pr-2 text-right">{prev === null ? "—" : pct(today[e], prev)}</td>
                    <td className="py-2 text-right">{i === 0 ? "—" : pct(today[e], today.homepage_view)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card !p-4 space-y-2">
        <h2 className="font-heading text-xl font-semibold text-pine">Today by language</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm sm:text-base">
            <thead>
              <tr className="border-b-2 border-gold">
                <th className="py-2 pr-2">Step</th>
                <th className="py-2 pr-2 text-right">English</th>
                <th className="py-2 pr-2 text-right">Español</th>
                <th className="py-2 pr-2 text-right">PT-BR</th>
                <th className="py-2 text-right">Deutsch</th>
              </tr>
            </thead>
            <tbody>
              {FUNNEL_EVENTS.map((e) => (
                <tr key={e} className="border-b border-gold/40">
                  <td className="py-2 pr-2">{FUNNEL_LABELS[e]}</td>
                  <td className="py-2 pr-2 text-right font-bold">{langToday.en[e]}</td>
                  <td className="py-2 pr-2 text-right font-bold">{langToday.es[e]}</td>
                  <td className="py-2 pr-2 text-right font-bold">{langToday["pt-br"][e]}</td>
                  <td className="py-2 text-right font-bold">{langToday.de[e]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-ink/70">Language tags start with this update; older events only appear in the totals.</p>
      </section>

      <LangDeviceSection today={mToday} week={m7} />
      <PixAbandonedSection pending={pixPending} abandoned={pixAbandoned} base={siteUrl()} />

      <section className="card !p-4 space-y-2" data-testid="wa-orders">
        <h2 className="font-heading text-xl font-semibold text-pine">PT-BR · entregas no WhatsApp</h2>
        {revenue.wa.length === 0 ? (
          <p className="text-sm text-ink/70">Nenhum pedido PT-BR com WhatsApp ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm sm:text-base">
              <thead>
                <tr className="border-b-2 border-gold">
                  <th className="py-2 pr-2">Pedido</th>
                  <th className="py-2 pr-2">WhatsApp</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody>
                {revenue.wa.map((o) => {
                  const link = `${siteUrl()}/api/orders/${o.id}/download`;
                  const href = waLink(o.whatsapp, waMessage(link, o.product === "photo" ? "photo" : "video"));
                  return (
                    <tr key={o.id} className="border-b border-gold/40">
                      <td className="py-1.5 pr-2">{o.names || "—"} <span className="text-ink/60">· {o.product === "photo" ? "foto" : "vídeo"} · {fmtTime(o.createdAt)}</span></td>
                      <td className="whitespace-nowrap py-1.5 pr-2">{prettyWhatsapp(o.whatsapp)}</td>
                      <td className="py-1.5 pr-2">{o.status === "ready" ? "pronto" : o.status}</td>
                      <td className="py-1.5 text-right">
                        {o.status === "ready" ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="inline-block rounded-xl bg-[#1F8F4A] px-3 py-1.5 font-bold text-white">Enviar no WhatsApp</a>
                        ) : (
                          <span className="text-ink/50">aguardando</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-sm text-ink/70">Abre o WhatsApp do cliente com a mensagem pronta e o link do vídeo/foto. Sem API paga.</p>
      </section>

      <section className="card !p-4 space-y-2" data-testid="ad-replies">
        <h2 className="font-heading text-xl font-semibold text-pine">Respostas prontas para comentários de anúncios (PT-BR)</h2>
        <ul className="divide-y divide-gold/40">
          {AD_REPLIES.map((r) => (
            <li key={r.title} className="flex items-start justify-between gap-3 py-2">
              <div>
                <p className="font-bold text-berry">{r.title}</p>
                <p className="text-sm">{r.text}</p>
              </div>
              <CopyButton text={r.text} />
            </li>
          ))}
        </ul>
      </section>

      <section className="card !p-4 space-y-2">
        <h2 className="font-heading text-xl font-semibold text-pine">Last 7 days</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm sm:text-base">
            <thead>
              <tr className="border-b-2 border-gold">
                <th className="py-2 pr-2">Date</th>
                {FUNNEL_EVENTS.map((e) => (
                  <th key={e} className="whitespace-nowrap px-2 py-2 text-right">
                    {FUNNEL_LABELS[e]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dates.map((d) => (
                <tr key={d} className="border-b border-gold/40">
                  <td className="whitespace-nowrap py-2 pr-2 font-bold">{d}</td>
                  {FUNNEL_EVENTS.map((e) => (
                    <td key={e} className="px-2 py-2 text-right">
                      {days[d][e]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card !p-4 space-y-2">
        <h2 className="font-heading text-xl font-semibold text-pine">Recent events (latest {recent.length})</h2>
        {recent.length === 0 ? (
          <p>No events logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm sm:text-base">
              <thead>
                <tr className="border-b-2 border-gold">
                  <th className="py-2 pr-2">Time (Central)</th>
                  <th className="py-2 pr-2">Event</th>
                  <th className="py-2 pr-2">Lang</th>
                  <th className="py-2">Email</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r, i) => (
                  <tr key={`${r.ts}-${i}`} className="border-b border-gold/40">
                    <td className="whitespace-nowrap py-1.5 pr-2">{fmtTime(r.ts)}</td>
                    <td className="py-1.5 pr-2">{FUNNEL_LABELS[r.event] ?? r.event}{r.durationMs ? ` (${(r.durationMs / 1000).toFixed(1)}s)` : ""}{r.sessionId ? ` · ${r.sessionId.slice(0, 8)}` : ""}</td>
                    <td className="py-1.5 pr-2 uppercase">{r.lang ?? ""}</td>
                    <td className="break-all py-1.5">{r.email ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
