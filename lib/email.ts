import { getResend } from "./clients";
import { requireEnv, siteUrl } from "./env";
import type { Locale } from "./locale";

// All customer emails. Big text and big buttons (many buyers are grandparents on phones).

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function shell(inner: string): string {
  return `<div style="font-family:Arial,sans-serif;font-size:20px;line-height:1.45;color:#2B1A14;background:#FFF8EC;padding:24px;max-width:520px">${inner}</div>`;
}
export function button(href: string, label: string, color = "#B3121F"): string {
  return `<p><a href="${esc(href)}" style="display:block;background:${color};color:#fff;text-decoration:none;text-align:center;font-size:24px;font-weight:bold;padding:20px;border-radius:14px">${esc(label)}</a></p>`;
}
const h1 = (t: string) => `<h1 style="color:#B3121F;font-size:28px">${esc(t)}</h1>`;
const p = (t: string) => `<p>${esc(t)}</p>`;

async function send(opts: { to: string; subject: string; html: string; headers?: Record<string, string>; scheduledAt?: string }): Promise<string | null> {
  const { data, error } = await getResend().emails.send({
    from: requireEnv("EMAIL_FROM"),
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    ...(opts.headers ? { headers: opts.headers } : {}),
    ...(opts.scheduledAt ? { scheduledAt: opts.scheduledAt } : {}),
  });
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}

export const emailEnabled = () => !!process.env.RESEND_API_KEY;

export async function sendPaidMail(o: { to: string; locale?: Locale; orderId: string; upgrade?: boolean }): Promise<void> {
  const es = o.locale === "es";
  const link = `${siteUrl()}/processing/${o.orderId}${es ? "?lang=es" : ""}`;
  await send({
    to: o.to,
    subject: es ? "¡Recibimos tu pedido! Estamos haciendo tu video 🎁" : "We got your order! Your video is being made 🎁",
    html: shell(
      es
        ? h1("¡Gracias! Estamos haciendo tu video.") +
            p("Normalmente toma de 2 a 5 minutos. Te enviaremos otro correo en cuanto esté listo. También puedes ver cómo va aquí:") +
            button(link, "Ver la página de mi video", "#1F6B3A") +
            p("¡Feliz Navidad!")
        : h1("Thank you! We are making your video.") +
            p("It usually takes 2 to 5 minutes. We will email you again the moment it is ready. You can also watch its progress here:") +
            button(link, "See My Video Page", "#1F6B3A") +
            p("Merry Christmas!"),
    ),
  });
}

export async function sendVideoReadyMail(o: { to: string; locale?: Locale; downloadUrl: string; bonusUrl?: string | null }): Promise<void> {
  const es = o.locale === "es";
  const bonus = o.bonusUrl
    ? es
      ? `<hr style="border:0;border-top:2px dashed #E0A526;margin:24px 0">` +
        p("También pagaste por un segundo video. Usa otra foto y otros nombres:") +
        button(o.bonusUrl, "Crear mi segundo video (¡ya está pagado!)", "#1F6B3A")
      : `<hr style="border:0;border-top:2px dashed #E0A526;margin:24px 0">` +
        p("You also have a second video included. Use a different photo and names:") +
        button(o.bonusUrl, "Create Your Second Video (Already Paid!)", "#1F6B3A")
    : "";
  await send({
    to: o.to,
    subject: es ? "Tu video de Navidad está listo 🎄" : "Your Christmas video is ready 🎄",
    html: shell(
      (es
        ? h1("¡Tu video de Navidad está listo!") + p("Toca el botón para descargarlo y compartirlo con tu familia.") + button(o.downloadUrl, "Descargar mi video")
        : h1("Your Christmas video is ready!") + p("Tap the button below to download it and share it with your family.") + button(o.downloadUrl, "Download My Video")) +
        bonus +
        p(es ? "¡Feliz Navidad!" : "Merry Christmas!"),
    ),
  });
}

export async function sendPhotoReadyMail(o: { to: string; locale?: Locale; orderId: string; downloadUrl: string; imageUrl: string }): Promise<void> {
  const es = o.locale === "es";
  const page = `${siteUrl()}/processing/${o.orderId}${es ? "?lang=es" : ""}#upgrade`;
  const img = `<p style="text-align:center"><img src="${esc(o.imageUrl)}" alt="" width="300" style="max-width:100%;border-radius:14px;border:3px solid #E0A526"></p>`;
  await send({
    to: o.to,
    subject: es ? "Tu foto de Navidad está lista 🎄" : "Your Christmas photo is ready 🎄",
    html: shell(
      es
        ? h1("¡Tu foto de Navidad está lista!") + img + button(o.downloadUrl, "Descargar mi foto") +
            `<hr style="border:0;border-top:2px dashed #E0A526;margin:24px 0">` +
            p("¿Quieres verla cobrar vida? Tu foto se convierte en un video animado con música y nieve.") +
            button(page, "Mejóralo al video animado por solo $25.00 más", "#1F6B3A") +
            p("¡Feliz Navidad!")
        : h1("Your Christmas photo is ready!") + img + button(o.downloadUrl, "Download My Photo") +
            `<hr style="border:0;border-top:2px dashed #E0A526;margin:24px 0">` +
            p("Want to see it come alive? Your photo becomes an animated video with music and falling snow.") +
            button(page, "Upgrade to the animated video for just $25.00 more", "#1F6B3A") +
            p("Merry Christmas!"),
    ),
  });
}

/** Scheduled 1 hour ahead with Resend scheduledAt; cancelled with resend.emails.cancel(id) if they pay. */
export async function scheduleAbandonedMail(o: { to: string; locale?: Locale; imageUrl: string; unsubscribeUrl: string; sendAt: Date }): Promise<string | null> {
  const es = o.locale === "es";
  const create = `${siteUrl()}${es ? "/es/create" : "/create"}`;
  const img = `<p style="text-align:center"><a href="${esc(create)}"><img src="${esc(o.imageUrl)}" alt="${es ? "Tu vista previa de Navidad" : "Your Christmas preview"}" width="300" style="max-width:100%;border-radius:14px;border:3px solid #E0A526"></a></p>`;
  const optOut = `<p style="font-size:14px;color:#6b5a50;margin-top:28px">${
    es
      ? `Este es el único recordatorio que te enviaremos. Si no quieres recibir más correos, <a href="${esc(o.unsubscribeUrl)}" style="color:#6b5a50">cancela la suscripción aquí</a>.`
      : `This is the only reminder we will send. If you would rather not get emails from us, <a href="${esc(o.unsubscribeUrl)}" style="color:#6b5a50">unsubscribe here</a>.`
  }</p>`;
  return send({
    to: o.to,
    scheduledAt: o.sendAt.toISOString(),
    headers: { "List-Unsubscribe": `<${o.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    subject: es ? "Tu video de Navidad te está esperando 🎄" : "Your Christmas video is waiting 🎄",
    html: shell(
      (es
        ? h1("Tu video de Navidad te está esperando") +
          img +
          p("Tu video de Navidad te está esperando — termínalo por $39.99 y llegará a tu correo en unos minutos.") +
          button(create, "Terminar mi video")
        : h1("Your Christmas video is waiting") +
          img +
          p("Your Christmas video is waiting — finish it for $39.99 and it will be in your inbox in a few minutes.") +
          button(create, "Finish My Video")) + optOut,
    ),
  });
}
