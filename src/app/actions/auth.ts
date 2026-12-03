"use server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { THEME_COOKIE } from "@/lib/theme";
import { cookies } from "next/headers";
import { LEGAL_VERSION } from "@/lib/site";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, users } from "@/db";
import { createSession, destroySession, getCurrentUser, requireUser } from "@/lib/auth";

export type FormState = { error?: string; ok?: string } | undefined;

const profileFields = {
  name: z.string().trim().min(3, "Escribe tu nombre completo"),
  phone: z.string().trim().min(7, "Teléfono inválido"),
  documentType: z.enum(["CC", "CE", "NIT", "PP", "TI"]),
  documentNumber: z.string().trim().min(4, "Documento inválido"),
  address: z.string().trim().min(5, "Escribe tu dirección"),
  city: z.string().trim().min(2, "Escribe tu ciudad"),
  department: z.string().trim().min(2, "Escribe tu departamento/estado"),
  country: z.string().trim().min(2, "Escribe tu país"),
  postalCode: z.string().trim().optional(),
};

const registerSchema = z.object({
  ...profileFields,
  email: z.string().trim().toLowerCase().email("Correo inválido"),
  password: z.string().min(8, "La contraseña debe tener mínimo 8 caracteres"),
  acceptTerms: z.literal("on", { errorMap: () => ({ message: "Debes aceptar los Términos y condiciones para crear tu cuenta" }) }),
  acceptPrivacy: z.literal("on", { errorMap: () => ({ message: "Debes autorizar el tratamiento de tus datos personales para crear tu cuenta" }) }),
});

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "/";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
};

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (fd.get("password") !== fd.get("confirm")) return { error: "Las contraseñas no coinciden" };
  const { password, acceptTerms: _t, acceptPrivacy: _p, ...data } = parsed.data;
  const now = new Date();
  // Prueba del consentimiento: fecha, versión aceptada y permiso (opcional) de promociones
  const consent = { termsAcceptedAt: now, privacyAcceptedAt: now, legalVersion: LEGAL_VERSION, marketingOptIn: fd.get("marketing") === "on" };

  const exists = await db.query.users.findFirst({ where: eq(users.email, data.email) });
  if (exists) return { error: "Ya existe una cuenta con ese correo" };

  const [u] = await db.insert(users)
    .values({ ...data, ...consent, passwordHash: await bcrypt.hash(password, 10) })
    .returning();
  await createSession({ sub: u.id, role: u.role, name: u.name });
  redirect(safeNext(fd.get("next")));
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const u = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!u || !(await bcrypt.compare(password, u.passwordHash))) return { error: "Correo o contraseña incorrectos" };
  if (u.disabled) return { error: "Tu cuenta está inhabilitada. Escríbenos si crees que es un error." };
  await createSession({ sub: u.id, role: u.role, name: u.name });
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
  await db.update(users).set(parsed.data).where(eq(users.id, me.id));
  return { ok: "Datos actualizados ✔" };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("/cuenta");
  const current = String(fd.get("current") || "");
  const next = String(fd.get("password") || "");
  if (next.length < 8) return { error: "La nueva contraseña debe tener mínimo 8 caracteres" };
  const u = await db.query.users.findFirst({ where: eq(users.id, me.id) });
  if (!u || !(await bcrypt.compare(current, u.passwordHash))) return { error: "La contraseña actual no es correcta" };
  await db.update(users).set({ passwordHash: await bcrypt.hash(next, 10) }).where(eq(users.id, me.id));
  return { ok: "Contraseña actualizada ✔" };
}

/** Guarda la apariencia (claro / oscuro / automático) en la cuenta del usuario. */
export async function setThemeAction(theme: string) {
  const t = theme === "dark" || theme === "light" ? theme : "system";
  // Se guarda en este dispositivo (sirve también sin cuenta) y, si hay sesión, en la cuenta
  cookies().set(THEME_COOKIE, t, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const me = await getCurrentUser();
  if (me) await db.update(users).set({ theme: t }).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return { ok: true, account: !!me };
}
