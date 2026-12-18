"use server";
import bcrypt from "bcryptjs";
import { invalidateMemo } from "@/lib/memo";
import { z } from "zod";
import { THEME_COOKIE } from "@/lib/theme";
import { cookies } from "next/headers";
import { LEGAL_VERSION } from "@/lib/site";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, users } from "@/db";
import { createSession, destroySession, getCurrentUser, requireUser } from "@/lib/auth";
import { clientIp, rateLimit, resetRateLimit, waitText } from "@/lib/security";
import { safeInternalPath } from "@/lib/safe-path";
import { sql } from "drizzle-orm";
import { colombianPhone, ONLY_CO_MSG, registrationAllowedFrom } from "@/lib/geo/colombia";
import { daneCode, daneName } from "@/lib/dane";

/** Los datos deben ser de Colombia: país, departamento y ciudad de la lista oficial (DANE) y teléfono colombiano */
function colombianProfile<T extends { phone: string; city: string; department: string; country: string }>(d: T): { ok: true; data: T } | { ok: false; error: string } {
  if (!/^\s*colombia\s*$/i.test(d.country)) return { ok: false, error: "Por ahora solo atendemos clientes en Colombia 🇨🇴" };
  const phone = colombianPhone(d.phone);
  if (!phone) return { ok: false, error: "Escribe un celular colombiano de 10 dígitos (ej. 300 123 4567)" };
  const dane = daneCode(d.city, d.department);
  if (!dane) return { ok: false, error: "Elige tu departamento y tu ciudad de la lista" };
  const official = daneName(dane);
  return { ok: true, data: { ...d, phone, country: "Colombia", ...(official ? { city: official.city, department: official.department } : {}) } };
}

export type FormState = { error?: string; ok?: string } | undefined;

const profileFields = {
  name: z.string().trim().max(120).min(3, "Escribe tu nombre completo"),
  phone: z.string().trim().max(30).min(7, "Teléfono inválido"),
  documentType: z.enum(["CC", "CE", "NIT", "PP", "TI"]),
  documentNumber: z.string().trim().max(30).min(4, "Documento inválido"),
  address: z.string().trim().max(200).min(5, "Escribe tu dirección"),
  city: z.string().trim().max(80).min(2, "Escribe tu ciudad"),
  department: z.string().trim().max(80).min(2, "Escribe tu departamento/estado"),
  country: z.string().trim().max(60).min(2, "Escribe tu país"),
  postalCode: z.string().trim().max(20).optional(),
};

const registerSchema = z.object({
  ...profileFields,
  email: z.string().trim().toLowerCase().max(200).email("Correo inválido"),
  password: z.string().min(8, "La contraseña debe tener mínimo 8 caracteres").max(72, "La contraseña puede tener máximo 72 caracteres"),
  acceptTerms: z.literal("on", { errorMap: () => ({ message: "Debes aceptar los Términos y condiciones para crear tu cuenta" }) }),
  acceptPrivacy: z.literal("on", { errorMap: () => ({ message: "Debes autorizar el tratamiento de tus datos personales para crear tu cuenta" }) }),
});

// Redirección después de entrar: solo a páginas de esta tienda (nunca a otro sitio)
const safeNext = (n: FormDataEntryValue | null) => safeInternalPath(n, "/");

const BCRYPT_COST = 12;
// Hash de relleno: si el correo no existe igual se hace una comparación, así no se puede adivinar qué correos están registrados por el tiempo de respuesta
const DUMMY_HASH = "$2a$12$9F15D1Okb63jr7asnmWIDeQDBlFQZMCLhny5ziqKcXqaUCQnDpGCm";

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  // Máximo 5 cuentas nuevas por hora desde la misma conexión (evita registros masivos con bots)
  const rl = await rateLimit(`register:${clientIp()}`, 5, 3600);
  if (rl.limited) return { error: `Demasiados registros desde esta conexión. Intenta de nuevo en ${waitText(rl.retryAfter)}.` };
  // Solo se crean cuentas desde Colombia (la tienda se puede ver desde cualquier país)
  if (!registrationAllowedFrom(clientIp())) return { error: ONLY_CO_MSG };
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const co = colombianProfile(parsed.data);
  if (!co.ok) return { error: co.error };
  parsed.data = co.data;
  if (fd.get("password") !== fd.get("confirm")) return { error: "Las contraseñas no coinciden" };
  const { password, acceptTerms: _t, acceptPrivacy: _p, ...data } = parsed.data;
  const now = new Date();
  // Prueba del consentimiento: fecha, versión aceptada y permiso (opcional) de promociones
  const consent = { termsAcceptedAt: now, privacyAcceptedAt: now, legalVersion: LEGAL_VERSION, marketingOptIn: fd.get("marketing") === "on" };

  const exists = await db.query.users.findFirst({ where: eq(users.email, data.email) });
  if (exists) return { error: "Ya existe una cuenta con ese correo" };

  const [u] = await db.insert(users)
    .values({ ...data, ...consent, passwordHash: await bcrypt.hash(password, BCRYPT_COST) })
    .returning();
  await createSession({ sub: u.id, role: u.role, name: u.name, sv: u.sessionVersion });
  redirect(safeNext(fd.get("next")));
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "").slice(0, 200);
  // Contra adivinar contraseñas: máx. 8 intentos por correo y 30 por conexión cada 15 minutos
  const ip = clientIp();
  const [byEmail, byIp] = await Promise.all([rateLimit(`login:email:${email}`, 8, 900), rateLimit(`login:ip:${ip}`, 30, 900)]);
  if (byEmail.limited || byIp.limited) return { error: `Demasiados intentos. Por seguridad espera ${waitText(Math.max(byEmail.retryAfter, byIp.retryAfter))} e intenta de nuevo.` };
  const u = await db.query.users.findFirst({ where: eq(users.email, email) });
  const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok) return { error: "Correo o contraseña incorrectos" };
  if (u.disabled) return { error: "Tu cuenta está inhabilitada. Escríbenos si crees que es un error." };
  await resetRateLimit(`login:email:${email}`);
  // Contraseñas guardadas con la seguridad anterior se actualizan solas al entrar
  if (bcrypt.getRounds(u.passwordHash) < BCRYPT_COST) await db.update(users).set({ passwordHash: await bcrypt.hash(password, BCRYPT_COST) }).where(eq(users.id, u.id)).catch(() => {});
  await createSession({ sub: u.id, role: u.role, name: u.name, sv: u.sessionVersion });
  let next = safeNext(fd.get("next"));
  if (next === "/" && u.role === "ADMIN") next = "/admin";
  redirect(next);
}

export async function logoutAction() {
  destroySession();
  redirect("/");
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("/cuenta");
  const parsed = z.object(profileFields).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const co = colombianProfile(parsed.data);
  if (!co.ok) return { error: co.error };
  await db.update(users).set(co.data).where(eq(users.id, me.id));
  // También en sus chats y en los pedidos que aún no se han despachado
  const { syncProfileToOrders } = await import("@/lib/profile-sync");
  const n = await syncProfileToOrders(me.id, me, { ...me, ...co.data }).catch((e) => { console.error("[perfil] sincronizar pedidos:", e); return 0; });
  const { revalidatePath } = await import("next/cache");
  revalidatePath("/cuenta", "layout");
  return { ok: n ? `Datos actualizados ✔ También se actualizaron en ${n} ${n === 1 ? "pedido que aún no se ha enviado" : "pedidos que aún no se han enviado"}.` : "Datos actualizados ✔" };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("/cuenta");
  const current = String(fd.get("current") || "");
  const next = String(fd.get("password") || "");
  if (next.length < 8) return { error: "La nueva contraseña debe tener mínimo 8 caracteres" };
  if (next.length > 72) return { error: "La contraseña puede tener máximo 72 caracteres" };
  const rl = await rateLimit(`pwd:${me.id}`, 5, 900);
  if (rl.limited) return { error: `Demasiados intentos. Espera ${waitText(rl.retryAfter)}.` };
  const u = await db.query.users.findFirst({ where: eq(users.id, me.id) });
  if (!u || !(await bcrypt.compare(current.slice(0, 200), u.passwordHash))) return { error: "La contraseña actual no es correcta" };
  // Nueva contraseña + nueva versión de sesión: se cierran las sesiones abiertas en otros dispositivos
  const [upd] = await db.update(users).set({ passwordHash: await bcrypt.hash(next, BCRYPT_COST), sessionVersion: sql`${users.sessionVersion} + 1` }).where(eq(users.id, me.id)).returning();
  await createSession({ sub: upd.id, role: upd.role, name: upd.name, sv: upd.sessionVersion });
  return { ok: "Contraseña actualizada ✔ Se cerró la sesión en tus otros dispositivos." };
}

/** Guarda la apariencia (claro / oscuro / automático) en la cuenta del usuario. */
export async function setThemeAction(theme: string) {
  const t = theme === "dark" || theme === "light" ? theme : "system";
  // Se guarda en este dispositivo (sirve también sin cuenta) y, si hay sesión, en la cuenta
  cookies().set(THEME_COOKIE, t, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const me = await getCurrentUser();
  if (me) await db.update(users).set({ theme: t }).where(eq(users.id, me.id));
  invalidateMemo(); revalidatePath("/", "layout");
  return { ok: true, account: !!me };
}
