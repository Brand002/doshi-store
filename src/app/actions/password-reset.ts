"use server";
import bcrypt from "bcryptjs";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, passwordResets, users } from "@/db";
import { createSession } from "@/lib/auth";
import { clientIp, rateLimit, resetRateLimit, waitText } from "@/lib/security";
import { mailEnabled, passwordChangedMail, resetCodeMail, sendMail } from "@/lib/mail";

/* Recuperar contraseña con un código de 6 dígitos enviado al correo.
   - La respuesta es la misma exista o no la cuenta (nadie puede averiguar qué correos están registrados).
   - El código se guarda como huella HMAC, vence en 15 minutos, sirve una sola vez y admite máximo 5 intentos. */

export type ResetState = { step: "email" | "code"; email?: string; error?: string; info?: string } | undefined;

const MINUTES = 15;
const MAX_ATTEMPTS = 5;
const BCRYPT_COST = 12;
const emailSchema = z.string().trim().toLowerCase().max(200).email("Escribe un correo válido");
const hashCode = (userId: string, code: string) =>
  createHmac("sha256", process.env.JWT_SECRET || "doshi-reset").update(`${userId}:${code}`).digest("hex");

/** Paso 1: el cliente escribe su correo y, si la cuenta existe, le llega un código. */
export async function requestResetAction(_: ResetState, fd: FormData): Promise<ResetState> {
  const parsed = emailSchema.safeParse(fd.get("email"));
  if (!parsed.success) return { step: "email", error: parsed.error.issues[0].message };
  const email = parsed.data;
  const resend = fd.get("resend") === "1";

  // Máx. 5 solicitudes por hora desde la misma conexión y 3 por correo
  const [byIp, byEmail] = await Promise.all([rateLimit(`reset:ip:${clientIp()}`, 5, 3600), rateLimit(`reset:email:${email}`, 3, 3600)]);
  if (byIp.limited || byEmail.limited)
    return { step: resend ? "code" : "email", email, error: `Ya pediste varios códigos. Por seguridad espera ${waitText(Math.max(byIp.retryAfter, byEmail.retryAfter))} e intenta de nuevo.` };
  if (process.env.NODE_ENV === "production" && !mailEnabled() && process.env.MAIL_DEBUG !== "true")
    return { step: "email", email, error: "La recuperación por correo no está disponible en este momento. Escríbenos por el chat y un asesor te ayuda." };

  const u = await db.query.users.findFirst({ where: eq(users.email, email), columns: { id: true, name: true, email: true, disabled: true } });
  if (u && !u.disabled) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    // Solo vale el último código: los anteriores sin usar se borran
    await db.delete(passwordResets).where(and(eq(passwordResets.userId, u.id), isNull(passwordResets.usedAt)));
    await db.insert(passwordResets).values({ userId: u.id, codeHash: hashCode(u.id, code), expiresAt: new Date(Date.now() + MINUTES * 60_000) });
    await sendMail({ to: u.email, name: u.name, ...resetCodeMail(u.name, code, MINUTES) });
  }
  return {
    step: "code",
    email,
    info: resend
      ? "Te enviamos un código nuevo. El anterior ya no sirve."
      : `Si ${email} tiene una cuenta, te llegó un código de 6 dígitos. Revisa también la carpeta de spam o promociones.`,
  };
}

/** Paso 2: el cliente escribe el código y su nueva contraseña. */
export async function confirmResetAction(_: ResetState, fd: FormData): Promise<ResetState> {
  const email = emailSchema.safeParse(fd.get("email"));
  if (!email.success) return { step: "email", error: "Vuelve a escribir tu correo." };
  const back = (error: string): ResetState => ({ step: "code", email: email.data, error });
  const code = String(fd.get("code") || "").replace(/\D/g, "");
  const password = String(fd.get("password") || "");
  if (code.length !== 6) return back("El código tiene 6 números.");
  if (password.length < 8) return back("La nueva contraseña debe tener mínimo 8 caracteres.");
  if (password.length > 72) return back("La contraseña puede tener máximo 72 caracteres.");
  if (password !== fd.get("confirm")) return back("Las contraseñas no coinciden.");

  const rl = await rateLimit(`reset:try:${clientIp()}`, 20, 900);
  if (rl.limited) return back(`Demasiados intentos. Espera ${waitText(rl.retryAfter)}.`);

  const invalid = back("El código no es correcto o ya venció. Revisa el último correo o pide un código nuevo.");
  const u = await db.query.users.findFirst({ where: eq(users.email, email.data) });
  if (!u || u.disabled) return invalid;
  const [r] = await db.select().from(passwordResets)
    .where(and(eq(passwordResets.userId, u.id), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())))
    .orderBy(desc(passwordResets.createdAt)).limit(1);
  if (!r) return invalid;
  if (r.attempts >= MAX_ATTEMPTS) return back("Te equivocaste muchas veces con este código. Pide uno nuevo.");

  const a = Buffer.from(hashCode(u.id, code)), b = Buffer.from(r.codeHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await db.update(passwordResets).set({ attempts: sql`${passwordResets.attempts} + 1` }).where(eq(passwordResets.id, r.id));
    const left = MAX_ATTEMPTS - r.attempts - 1;
    return back(left > 0 ? `Código incorrecto. Te quedan ${left} intento${left === 1 ? "" : "s"}.` : "Te equivocaste muchas veces con este código. Pide uno nuevo.");
  }

  // Marca el código como usado de forma atómica (si llegan dos envíos a la vez, solo uno cambia la contraseña)
  const [claimed] = await db.update(passwordResets).set({ usedAt: new Date() })
    .where(and(eq(passwordResets.id, r.id), isNull(passwordResets.usedAt))).returning();
  if (!claimed) return invalid;

  // Nueva contraseña + nueva versión de sesión: se cierran las sesiones abiertas en otros dispositivos
  const [upd] = await db.update(users)
    .set({ passwordHash: await bcrypt.hash(password, BCRYPT_COST), sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, u.id)).returning();
  await db.delete(passwordResets).where(eq(passwordResets.userId, u.id));
  await resetRateLimit(`login:email:${u.email}`);
  await sendMail({ to: u.email, name: u.name, ...passwordChangedMail(u.name) });

  await createSession({ sub: upd.id, role: upd.role, name: upd.name, sv: upd.sessionVersion });
  redirect(upd.role === "ADMIN" ? "/admin" : "/cuenta?clave=actualizada");
}

/** Una sola acción para el formulario (así la pantalla siempre muestra la última respuesta). */
export async function resetAction(prev: ResetState, fd: FormData): Promise<ResetState> {
  return fd.get("op") === "confirm" ? confirmResetAction(prev, fd) : requestResetAction(prev, fd);
}
