import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, communityBans, communityMessages } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** POST /api/admin/comunidad { action: "delete" | "ban", id } → moderar el chat general */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me || me.role !== "ADMIN") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const b = await req.json().catch(() => null) as { action?: string; id?: string } | null;
  const id = typeof b?.id === "string" ? b.id.slice(0, 64) : "";
  const [m] = id ? await db.select().from(communityMessages).where(eq(communityMessages.id, id)) : [];
  if (!m) return NextResponse.json({ error: "Mensaje no encontrado" }, { status: 404 });
  if (b?.action === "ban") {
    // Bloquea 7 días al autor (su navegador y, si tiene, su cuenta) y borra todos sus mensajes
    const until = new Date(Date.now() + 7 * 24 * 3600 * 1000);
    for (const key of [`v:${m.visitor}`, ...(m.userId ? [`u:${m.userId}`] : [])])
      await db.insert(communityBans).values({ key, until }).onConflictDoUpdate({ target: communityBans.key, set: { until } });
    await db.delete(communityMessages).where(eq(communityMessages.visitor, m.visitor));
    return NextResponse.json({ ok: true });
  }
  await db.delete(communityMessages).where(eq(communityMessages.id, id));
  return NextResponse.json({ ok: true });
}
