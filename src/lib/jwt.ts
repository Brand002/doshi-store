// Funciones JWT compatibles con Edge (middleware) y Node.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "doshi_session";
export const SESSION_DAYS = 7;

export type SessionPayload = { sub: string; role: "ADMIN" | "CUSTOMER"; name: string };

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET debe tener al menos 32 caracteres");
  return new TextEncoder().encode(s);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT({ role: payload.role, name: payload.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token?: string): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { sub: payload.sub as string, role: payload.role as SessionPayload["role"], name: payload.name as string };
  } catch {
    return null;
  }
}
