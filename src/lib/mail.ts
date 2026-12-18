import "server-only";
import { SITE } from "@/lib/site";

/**
 * Envío de correos de la tienda con Brevo (plan gratis: 300 correos al día).
 * Variables en el hosting:
 *   BREVO_API_KEY   → Brevo → Configuración → SMTP y API → "Claves API" (empieza por xkeysib-)
 *   MAIL_FROM       → correo remitente VERIFICADO en Brevo (Remitentes, dominios e IPs dedicadas)
 *   MAIL_FROM_NAME  → nombre que ve el cliente (por defecto "Doshi Store")
 * Sin BREVO_API_KEY, en tu PC el correo se muestra en la consola (para probar); en el hosting no se envía nada.
 */
export const mailEnabled = () => Boolean(process.env.BREVO_API_KEY?.trim() && process.env.MAIL_FROM?.trim());

type Mail = { to: string; name?: string; subject: string; html: string; text: string };

export async function sendMail(m: Mail): Promise<boolean> {
  if (!mailEnabled()) {
    if (process.env.NODE_ENV !== "production" || process.env.MAIL_DEBUG === "true") console.log(`[correo de prueba] para ${m.to} · ${m.subject}\n${m.text}`);
    else console.error("[correo] Falta BREVO_API_KEY o MAIL_FROM: no se envió", m.subject);
    return false;
  }
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY!.trim(), "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: process.env.MAIL_FROM!.trim(), name: process.env.MAIL_FROM_NAME?.trim() || SITE.name },
        to: [{ email: m.to, ...(m.name ? { name: m.name } : {}) }],
        replyTo: { email: SITE.supportEmail, name: SITE.name },
        subject: m.subject,
        htmlContent: m.html,
        textContent: m.text,
        tags: ["tienda"],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) { console.error("[correo] Brevo respondió", res.status, (await res.text().catch(() => "")).slice(0, 300)); return false; }
    return true;
  } catch (e) {
    console.error("[correo] no se pudo enviar:", (e as Error).message);
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plantilla sencilla con los colores de Doshi (funciona en Gmail, Outlook y celular). */
export function mailLayout(title: string, body: string) {
  const site = SITE.url.replace(/\/$/, "");
  return `<!doctype html><html lang="es"><body style="margin:0;background:#faf7ff;font-family:Arial,Helvetica,sans-serif;color:#1d1530">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7ff;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;border:2px solid #e9ddff">
<tr><td align="center" style="padding:28px 28px 8px"><img src="${site}/icons/doshi-logo.png" width="64" height="64" alt="Doshi Store" style="border-radius:16px;display:block"></td></tr>
<tr><td align="center" style="padding:4px 28px 0"><h1 style="margin:8px 0 0;font-size:22px;color:#8540f5">${esc(title)}</h1></td></tr>
<tr><td style="padding:16px 28px 24px;font-size:15px;line-height:1.6">${body}</td></tr>
<tr><td align="center" style="padding:0 28px 24px;font-size:12px;color:#9b93ae">${esc(SITE.name)}<br>¿Dudas? Escríbenos por el chat de ${esc(SITE.url.replace(/^https?:\/\//, ""))}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Aviso al cliente: un asesor tomó su chat (sin mostrar el contenido de los mensajes) */
export function chatTakenMail(name: string, from: string) {
  const first = esc(name.split(" ")[0] || "");
  const link = `${SITE.url.replace(/\/$/, "")}/?chat=1`;
  return {
    subject: `Un asesor de ${SITE.name} está atendiendo tu chat 💬`,
    html: mailLayout("Te están atendiendo", `
<p style="margin:0 0 12px">Hola ${first} 👋, <b>${esc(from)}</b>, asesor de ${esc(SITE.name)}, tomó tu chat y te va a atender.</p>
<p style="margin:0 0 16px">Entra a la tienda para ver los mensajes y responder.</p>
<p style="margin:0 0 12px;text-align:center"><a href="${link}" style="display:inline-block;background:#8540f5;color:#fff;text-decoration:none;font-weight:bold;border-radius:12px;padding:12px 20px">Abrir el chat</a></p>
<p style="margin:0;font-size:13px;color:#7a728d">Inicia sesión con tu cuenta para ver la conversación.</p>`),
    text: `Hola ${name.split(" ")[0] || ""}, ${from}, asesor de ${SITE.name}, tomó tu chat y te va a atender. Entra a la tienda para ver los mensajes (inicia sesión): ${link}`,
  };
}

/** Envía el aviso "un asesor tomó tu chat" (solo a clientes con cuenta; máx. 1 cada 30 min por chat) */
export async function notifyChatTaken(conv: { id: string; userId: string | null; email: string | null; name: string }, from: string) {
  if (!conv.userId || !conv.email) return;
  const { rateLimit } = await import("@/lib/security");
  if ((await rateLimit(`chatmail:${conv.id}`, 1, 1800)).limited) return;
  await sendMail({ to: conv.email, name: conv.name, ...chatTakenMail(conv.name, from) }).catch(() => false);
}

export function resetCodeMail(name: string, code: string, minutes: number) {
  const first = esc(name.split(" ")[0] || "");
  return {
    subject: `${code} es tu código para cambiar la contraseña`,
    html: mailLayout("Recupera tu contraseña", `
<p style="margin:0 0 12px">Hola ${first} 👋, recibimos una solicitud para cambiar la contraseña de tu cuenta en ${esc(SITE.name)}.</p>
<p style="margin:0 0 8px">Tu código es:</p>
<p style="margin:0 0 12px;text-align:center"><span style="display:inline-block;background:#f6f0ff;border-radius:14px;padding:14px 22px;font-size:32px;font-weight:bold;letter-spacing:8px;color:#5b21b6">${code}</span></p>
<p style="margin:0 0 12px">Escríbelo en la tienda para crear tu nueva contraseña. Vence en <b>${minutes} minutos</b> y solo sirve una vez.</p>
<p style="margin:0;font-size:13px;color:#7a728d">Si no fuiste tú, ignora este correo: tu contraseña no cambia. Nunca compartas este código; nadie de la tienda te lo va a pedir.</p>`),
    text: `Hola ${name.split(" ")[0] || ""}, tu código para cambiar la contraseña en ${SITE.name} es: ${code}\nVence en ${minutes} minutos y solo sirve una vez.\nSi no fuiste tú, ignora este correo. Nunca compartas este código.`,
  };
}

export function passwordChangedMail(name: string) {
  const first = esc(name.split(" ")[0] || "");
  const when = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date());
  return {
    subject: "Tu contraseña de Doshi Store cambió",
    html: mailLayout("Contraseña actualizada", `
<p style="margin:0 0 12px">Hola ${first}, la contraseña de tu cuenta se cambió el <b>${esc(when)}</b>. Por seguridad cerramos la sesión en tus otros dispositivos.</p>
<p style="margin:0;font-size:13px;color:#7a728d">¿No fuiste tú? Escríbenos de inmediato por el chat de la tienda.</p>`),
    text: `Hola ${name.split(" ")[0] || ""}, la contraseña de tu cuenta en ${SITE.name} se cambió el ${when}. Si no fuiste tú, escríbenos de inmediato por el chat de la tienda.`,
  };
}
