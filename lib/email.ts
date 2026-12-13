import { getResend } from "./clients";
import { requireEnv, siteUrl } from "./env";
import { localePath, moneyFor, pricesFor, qLang, tr, type Locale } from "./locale";
import { getSiteConfig } from "./site-config";
import { fill, priceTable, priceVars } from "./site-config-shared";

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
  const L = o.locale;
  const link = `${siteUrl()}/processing/${o.orderId}${qLang(L)}`;
  await send({
    to: o.to,
    subject: tr(L, "We got your order! Your video is being made 🎁", "¡Recibimos tu pedido! Estamos haciendo tu video 🎁", "Recebemos seu pedido! Seu vídeo está sendo feito 🎁", "Wir haben Ihre Bestellung erhalten! Ihr Video wird gerade erstellt 🎁"),
    html: shell(
      tr(
        L,
        h1("Thank you! We are making your video.") +
          p("It usually takes 2 to 5 minutes. We will email you again the moment it is ready. You can also watch its progress here:") +
          button(link, "See My Video Page", "#1F6B3A") +
          p("Merry Christmas!"),
        h1("¡Gracias! Estamos haciendo tu video.") +
          p("Normalmente toma de 2 a 5 minutos. Te enviaremos otro correo en cuanto esté listo. También puedes ver cómo va aquí:") +
          button(link, "Ver la página de mi video", "#1F6B3A") +
          p("¡Feliz Navidad!"),
        h1("Obrigado! Estamos fazendo seu vídeo.") +
          p("Normalmente leva de 2 a 5 minutos. Vamos te mandar outro e-mail assim que ficar pronto. Você também pode acompanhar aqui:") +
          button(link, "Ver a página do meu vídeo", "#1F6B3A") +
          p("Feliz Natal!"),
        h1("Vielen Dank! Wir erstellen Ihr Video.") +
          p("Das dauert meist 2 bis 5 Minuten. Sobald es fertig ist, schreiben wir Ihnen noch einmal. Den Fortschritt können Sie auch hier verfolgen:") +
          button(link, "Meine Video-Seite öffnen", "#1F6B3A") +
          p("Frohe Weihnachten!"),
      ),
    ),
  });
}

export async function sendVideoReadyMail(o: { to: string; locale?: Locale; downloadUrl: string; bonusUrl?: string | null }): Promise<void> {
  const L = o.locale;
  const hr = `<hr style="border:0;border-top:2px dashed #E0A526;margin:24px 0">`;
  const bonus = o.bonusUrl
    ? hr +
      tr(
        L,
        p("You also have a second video included. Use a different photo and names:") + button(o.bonusUrl, "Create Your Second Video (Already Paid!)", "#1F6B3A"),
        p("También pagaste por un segundo video. Usa otra foto y otros nombres:") + button(o.bonusUrl, "Crear mi segundo video (¡ya está pagado!)", "#1F6B3A"),
        p("Você também tem um segundo vídeo incluído. Use outra foto e outros nomes:") + button(o.bonusUrl, "Criar meu segundo vídeo (já está pago!)", "#1F6B3A"),
        p("Ein zweites Video ist ebenfalls inklusive. Verwenden Sie ein anderes Foto und andere Namen:") + button(o.bonusUrl, "Zweites Video erstellen (bereits bezahlt!)", "#1F6B3A"),
      )
    : "";
  await send({
    to: o.to,
    subject: tr(L, "Your Christmas video is ready 🎄", "Tu video de Navidad está listo 🎄", "Seu vídeo de Natal está pronto 🎄", "Ihr Weihnachtsvideo ist fertig 🎄"),
    html: shell(
      tr(
        L,
        h1("Your Christmas video is ready!") + p("Tap the button below to download it and share it with your family.") + button(o.downloadUrl, "Download My Video"),
        h1("¡Tu video de Navidad está listo!") + p("Toca el botón para descargarlo y compartirlo con tu familia.") + button(o.downloadUrl, "Descargar mi video"),
        h1("Seu vídeo de Natal está pronto!") + p("Toque no botão abaixo para baixar e compartilhar com sua família.") + button(o.downloadUrl, "Baixar meu vídeo"),
        h1("Ihr Weihnachtsvideo ist fertig!") + p("Tippen Sie auf den Button, um es herunterzuladen und mit Ihrer Familie zu teilen.") + button(o.downloadUrl, "Mein Video herunterladen"),
      ) +
        bonus +
        p(tr(L, "Merry Christmas!", "¡Feliz Navidad!", "Feliz Natal!", "Frohe Weihnachten!")),
    ),
  });
}

export async function sendPhotoReadyMail(o: { to: string; locale?: Locale; orderId: string; downloadUrl: string; imageUrl: string }): Promise<void> {
  const L = o.locale;
  const page = `${siteUrl()}/processing/${o.orderId}${qLang(L)}#upgrade`;
  const img = `<p style="text-align:center"><img src="${esc(o.imageUrl)}" alt="" width="300" style="max-width:100%;border-radius:14px;border:3px solid #E0A526"></p>`;
  const hr = `<hr style="border:0;border-top:2px dashed #E0A526;margin:24px 0">`;
  const up = moneyFor(L, priceTable(await getSiteConfig(), L).upgrade);
  await send({
    to: o.to,
    subject: tr(L, "Your Christmas photo is ready 🎄", "Tu foto de Navidad está lista 🎄", "Sua foto de Natal está pronta 🎄", "Ihr Weihnachtsfoto ist fertig 🎄"),
    html: shell(
      tr(
        L,
        h1("Your Christmas photo is ready!") + img + button(o.downloadUrl, "Download My Photo") + hr +
          p("Want to see it come alive? Your photo becomes an animated video with music and falling snow.") +
          button(page, `Upgrade to the animated video for just ${up} more`, "#1F6B3A") +
          p("Merry Christmas!"),
        h1("¡Tu foto de Navidad está lista!") + img + button(o.downloadUrl, "Descargar mi foto") + hr +
          p("¿Quieres verla cobrar vida? Tu foto se convierte en un video animado con música y nieve.") +
          button(page, `Mejóralo al video animado por solo ${up} más`, "#1F6B3A") +
          p("¡Feliz Navidad!"),
        h1("Sua foto de Natal está pronta!") + img + button(o.downloadUrl, "Baixar minha foto") + hr +
          p("Quer ver ela ganhar vida? Sua foto vira um vídeo animado com música e neve caindo.") +
          button(page, `Transformar em vídeo animado por só mais ${up}`, "#1F6B3A") +
          p("Feliz Natal!"),
        h1("Ihr Weihnachtsfoto ist fertig!") + img + button(o.downloadUrl, "Mein Foto herunterladen") + hr +
          p("Möchten Sie es zum Leben erwecken? Aus Ihrem Foto wird ein animiertes Video mit Musik und fallendem Schnee.") +
          button(page, `Für nur ${up} mehr zum animierten Video upgraden`, "#1F6B3A") +
          p("Frohe Weihnachten!"),
      ),
    ),
  });
}

/** Scheduled 1 hour ahead with Resend scheduledAt; cancelled with resend.emails.cancel(id) if they pay. */
export async function scheduleAbandonedMail(o: { to: string; locale?: Locale; imageUrl: string; unsubscribeUrl: string; sendAt: Date }): Promise<string | null> {
  const L = o.locale;
  const create = `${siteUrl()}${localePath(L ?? "en", "/create")}`;
  const alt = tr(L, "Your Christmas preview", "Tu vista previa de Navidad", "Sua prévia de Natal", "Ihre Weihnachtsvorschau");
  const img = `<p style="text-align:center"><a href="${esc(create)}"><img src="${esc(o.imageUrl)}" alt="${alt}" width="300" style="max-width:100%;border-radius:14px;border:3px solid #E0A526"></a></p>`;
  const unsub = `<a href="${esc(o.unsubscribeUrl)}" style="color:#6b5a50">`;
  const optOut = `<p style="font-size:14px;color:#6b5a50;margin-top:28px">${tr(
    L,
    `This is the only reminder we will send. If you would rather not get emails from us, ${unsub}unsubscribe here</a>.`,
    `Este es el único recordatorio que te enviaremos. Si no quieres recibir más correos, ${unsub}cancela la suscripción aquí</a>.`,
    `Este é o único lembrete que vamos enviar. Se preferir não receber nossos e-mails, ${unsub}cancele a inscrição aqui</a>.`,
    `Dies ist die einzige Erinnerung, die wir Ihnen schicken. Wenn Sie keine E-Mails von uns möchten, ${unsub}melden Sie sich hier ab</a>.`,
  )}</p>`;
  const cfg = await getSiteConfig();
  const LL = L ?? "en";
  const v = priceVars(cfg, LL);
  const E = cfg.copy[LL].email;
  return send({
    to: o.to,
    scheduledAt: o.sendAt.toISOString(),
    headers: { "List-Unsubscribe": `<${o.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    subject: fill(E.abandonedSubject, v),
    html: shell(
      h1(fill(E.abandonedHeading, v)) + img +
        fill(E.abandonedBody, v).split(/\n\s*\n/).map((x) => p(x)).join("") +
        button(create, fill(E.abandonedButton, v)) + optOut,
    ),
  });
}

/** PT-BR: inline Pix QR expired unpaid. One per order; resume link brings the saved preview back for a fresh QR. */
/** Sent at Pix QR creation: the Copia e Cola code and a link to follow the video (recovers closed Facebook-browser sessions). */
export async function sendPixPendingMail(o: { to: string; names: string[]; pixCode: string; orderUrl: string; unsubscribeUrl: string }): Promise<string | null> {
  const who = o.names.filter(Boolean).join(", ");
  return send({
    to: o.to,
    headers: { "List-Unsubscribe": `<${o.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    subject: "Seu Pix está pronto — o vídeo de Natal chega neste e-mail 🎄",
    html: shell(
      h1(who ? `O filme de Natal de ${who} está esperando o seu Pix` : "Seu filme de Natal está esperando o seu Pix") +
        p("Se a página fechou, sem problema: copie o código abaixo e cole no app do seu banco em Pix Copia e Cola. O código vale por 20 minutos.") +
        `<p style="word-break:break-all;font-family:monospace;font-size:13px;background:#FFF8EC;border:2px dashed #165B33;border-radius:12px;padding:10px">${esc(o.pixCode)}</p>` +
        p("Assim que o pagamento cair, seu vídeo fica pronto em poucos minutos e chega aqui neste e-mail. Você também pode acompanhar pelo botão:") +
        button(o.orderUrl, "Ver meu vídeo") +
        `<p style="font-size:14px;color:#6b5a50;margin-top:28px">Se preferir não receber nossos e-mails, <a href="${esc(o.unsubscribeUrl)}" style="color:#6b5a50">cancele a inscrição aqui</a>.</p>`,
    ),
  });
}

export async function sendPixRecoveryMail(o: { to: string; names: string[]; imageUrl: string; resumeUrl: string; unsubscribeUrl: string }): Promise<string | null> {
  const who = o.names.filter(Boolean).join(", ");
  const img = o.imageUrl ? `<p style="text-align:center"><a href="${esc(o.resumeUrl)}"><img src="${esc(o.imageUrl)}" alt="Sua prévia de Natal" width="300" style="max-width:100%;border-radius:14px;border:3px solid #E0A526"></a></p>` : "";
  return send({
    to: o.to,
    headers: { "List-Unsubscribe": `<${o.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    subject: "Seu Pix expirou — sua prévia ainda está salva! 🎄",
    html: shell(
      h1("Seu Pix expirou — mas sua prévia continua salva!") + img +
        p(who ? `O vídeo de Natal de ${who} está quase pronto. O código Pix vale só por alguns minutos, então ele expirou antes do pagamento.` : "Seu vídeo de Natal está quase pronto. O código Pix vale só por alguns minutos, então ele expirou antes do pagamento.") +
        p("Toque no botão: sua prévia volta na hora e você gera um Pix novo em 1 segundo.") +
        button(o.resumeUrl, "Gerar um Pix novo") +
        `<p style="font-size:14px;color:#6b5a50;margin-top:28px">Se preferir não receber nossos e-mails, <a href="${esc(o.unsubscribeUrl)}" style="color:#6b5a50">cancele a inscrição aqui</a>.</p>`,
    ),
  });
}
