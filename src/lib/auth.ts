import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import { SESSION_COOKIE, SESSION_DAYS, signSession, verifySession, type SessionPayload } from "./jwt";

export async function createSession(p: SessionPayload) {
  const token = await signSession(p);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function destroySession() {
  cookies().delete(SESSION_COOKIE);
}

/** Usuario de la sesión, leído de la base de datos (una vez por petición). Null si no existe o está inhabilitado. */
export const getCurrentUser = cache(async () => {
  const s = await verifySession(cookies().get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const u = await db.query.users.findFirst({ where: eq(users.id, s.sub) });
  if (!u || u.disabled) return null;
  // Si cambió la contraseña en otro dispositivo, las sesiones anteriores dejan de valer
  if ((s.sv ?? 0) !== (u.sessionVersion ?? 0)) return null;
  const { passwordHash: _ph, ...safe } = u;
  return safe;
});

/** Sesión activa: si el admin inhabilita la cuenta, la sesión deja de valer de inmediato. */
export async function getSession(): Promise<SessionPayload | null> {
  const u = await getCurrentUser();
  return u ? { sub: u.id, role: u.role, name: u.name } : null;
}

export async function requireUser(next = "/") {
  const u = await getCurrentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function requireAdmin() {
  const u = await getCurrentUser();
  if (!u) redirect("/login?next=/admin");
  if (u.role !== "ADMIN") redirect("/"); // rol leído de la base de datos: siempre actualizado
  return u;
}
