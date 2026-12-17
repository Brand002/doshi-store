import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { lt } from "drizzle-orm";
import { db, visits } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|pingdom|uptime|curl|wget|python|node-fetch|axios/i;
const COOKIE = "dvid";

/**
 * POST /api/track  { path, kind? } → registra una visita (estadísticas propias del Resumen).
 * Anónimo: un id al azar en una cookie propia; no se guardan IP, nombre ni navegador exacto. No cuenta bots ni admins.
 */
export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 });
  let body: { path?: unknown; kind?: unknown } = {};
  try { body = JSON.parse(await req.text()); } catch { return new NextResponse(null, { status: 204 }); }
  const path = typeof body.path === "string" ? body.path.split(/[?#]/)[0].slice(0, 160) : "";
  if (!path.startsWith("/") || path.startsWith("/admin") || path.startsWith("/api")) return new NextResponse(null, { status: 204 });
  const kind = body.kind === "cart" ? "cart" : "page";

  const jar = cookies();
  let visitor = jar.get(COOKIE)?.value ?? "";
  const isNew = !/^[\w-]{20,40}$/.test(visitor);
  if (isNew) visitor = randomUUID();

  const res = new NextResponse(null, { status: 204 });
  if (isNew) res.cookies.set(COOKIE, visitor, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 24 * 3600 });

  // Máx. 120 registros por hora por visitante (recargas seguidas o abuso)
  if ((await rateLimit(`trk:${visitor}`, 120, 3600)).limited) return res;
  const user = await getCurrentUser().catch(() => null);
  if (user?.role === "ADMIN") return res; // tus propias visitas no cuentan

  await db.insert(visits).values({ visitor, userId: user?.id ?? null, path, kind, device: /Mobi|Android|iPhone|iPad/i.test(ua) ? "mobile" : "desktop" }).catch(() => {});
  // Limpieza ocasional: se guardan 90 días
  if (Math.random() < 0.01) await db.delete(visits).where(lt(visits.at, new Date(Date.now() - 90 * 24 * 3600 * 1000))).catch(() => {});
  return res;
}
