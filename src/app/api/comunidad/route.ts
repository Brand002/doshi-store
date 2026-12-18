import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { and, asc, desc, eq, gt, gte, or } from "drizzle-orm";
import { db, communityBans, communityMessages } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/security";
import { cleanText, guestName, memberName, weekStart, weeklyWipe } from "@/lib/community";

export const dynamic = "force-dynamic";
const COOKIE = "dvid"; // el mismo id anónimo de las estadísticas

function visitorId() {
  const v = cookies().get(COOKIE)?.value ?? "";
  return /^[\w-]{20,40}$/.test(v) ? { id: v, isNew: false } : { id: randomUUID(), isNew: true };
}
const pub = (m: typeof communityMessages.$inferSelect, me: { visitor: string; userId: string | null }) => ({
  id: m.id, author: m.author, member: !!m.userId, content: m.content, createdAt: m.createdAt.toISOString(),
  mine: m.visitor === me.visitor || (!!me.userId && m.userId === me.userId),
});

/** GET /api/comunidad?after= → mensajes de esta semana (o los nuevos) y el nombre con el que escribe el visitante */
export async function GET(req: Request) {
  await weeklyWipe();
  const after = new URL(req.url).searchParams.get("after");
  const user = await getCurrentUser().catch(() => null);
  const v = visitorId();
  const since = after && !Number.isNaN(Date.parse(after)) ? gt(communityMessages.createdAt, new Date(after)) : gte(communityMessages.createdAt, weekStart());
  const rows = after
    ? await db.select().from(communityMessages).where(since).orderBy(asc(communityMessages.createdAt)).limit(200)
    : (await db.select().from(communityMessages).where(since).orderBy(desc(communityMessages.createdAt)).limit(200)).reverse();
  const ids = after ? (await db.select({ id: communityMessages.id }).from(communityMessages)).map((r) => r.id) : undefined;
  const me = { visitor: v.id, userId: user?.id ?? null };
  const res = NextResponse.json({ me: user ? memberName(user.name) : guestName(v.id), member: !!user, messages: rows.map((m) => pub(m, me)), ids });
  if (v.isNew) res.cookies.set(COOKIE, v.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 24 * 3600 });
  return res;
}

/** POST /api/comunidad { text } → publica un mensaje (solo texto) */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? cleanText(body.text) : "";
  if (!text) return NextResponse.json({ error: "Escribe un mensaje" }, { status: 400 });
  const user = await getCurrentUser().catch(() => null);
  const v = visitorId();
  // Bloqueado por el administrador
  const [ban] = await db.select().from(communityBans).where(and(
    or(eq(communityBans.key, `v:${v.id}`), user ? eq(communityBans.key, `u:${user.id}`) : eq(communityBans.key, "-")),
    gt(communityBans.until, new Date())));
  if (ban) return NextResponse.json({ error: "No puedes escribir en el chat general por ahora." }, { status: 403 });
  // Anti-spam: 1 mensaje cada 3 s y máx. 20 por 5 min; no repetir el mismo texto seguido
  if ((await rateLimit(`com3:${v.id}`, 1, 3)).limited || (await rateLimit(`com5:${v.id}`, 20, 300)).limited)
    return NextResponse.json({ error: "Vas muy rápido 😅 Espera un momento." }, { status: 429 });
  const [last] = await db.select({ content: communityMessages.content }).from(communityMessages).where(eq(communityMessages.visitor, v.id)).orderBy(desc(communityMessages.createdAt)).limit(1);
  if (last?.content === text) return NextResponse.json({ error: "Ya enviaste ese mensaje." }, { status: 409 });

  await weeklyWipe();
  const [m] = await db.insert(communityMessages).values({
    author: user ? memberName(user.name) : guestName(v.id), userId: user?.id ?? null, visitor: v.id, content: text,
  }).returning();
  const res = NextResponse.json({ message: pub(m, { visitor: v.id, userId: user?.id ?? null }) });
  if (v.isNew) res.cookies.set(COOKIE, v.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 24 * 3600 });
  return res;
}
