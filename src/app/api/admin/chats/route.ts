import { NextResponse } from "next/server";
import { and, desc, eq, gt, inArray, sql, count } from "drizzle-orm";
import { db, chatConversations } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getAdminBadge } from "@/lib/push";

export const dynamic = "force-dynamic";

/** GET /api/admin/chats?filtro=abiertos|todos → lista de conversaciones para el panel (y contador de chats esperando). */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me || me.role !== "ADMIN") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const filtro = new URL(req.url).searchParams.get("filtro") ?? "abiertos";
  if (filtro !== "contador") { const { cleanupChatPhotos } = await import("@/lib/chat-photos"); await cleanupChatPhotos(); } // fotos de más de 5 días

  const [{ waiting }] = await db.select({ waiting: count() }).from(chatConversations).where(eq(chatConversations.status, "waiting"));
  if (filtro === "contador") {
    const badge = await getAdminBadge().catch(() => null);
    return NextResponse.json({ waiting, attention: badge?.unread ?? waiting, badge });
  }

  const where = filtro === "todos"
    ? gt(chatConversations.lastMessageAt, new Date(Date.now() - 30 * 24 * 3600 * 1000))
    : inArray(chatConversations.status, ["waiting", "active"]);

  const rows = await db.select({
    id: chatConversations.id, name: chatConversations.name, email: chatConversations.email, userId: chatConversations.userId,
    status: chatConversations.status, adminName: chatConversations.adminName, adminId: chatConversations.adminId,
    handoffAt: chatConversations.handoffAt, lastMessageAt: chatConversations.lastMessageAt, adminSeenAt: chatConversations.adminSeenAt,
    last: sql<string | null>`(SELECT content FROM chat_messages m WHERE m.conversation_id = chat_conversations.id ORDER BY m.created_at DESC LIMIT 1)`,
    unread: sql<number>`(SELECT count(*)::int FROM chat_messages m WHERE m.conversation_id = chat_conversations.id AND m.role = 'user' AND m.created_at > COALESCE(chat_conversations.admin_seen_at, chat_conversations.handoff_at, 'epoch'::timestamptz))`,
  })
    .from(chatConversations)
    .where(and(where, filtro === "todos" ? sql`EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id = chat_conversations.id)` : undefined))
    .orderBy(sql`CASE ${chatConversations.status} WHEN 'waiting' THEN 0 WHEN 'active' THEN 1 ELSE 2 END`, desc(chatConversations.lastMessageAt))
    .limit(100);

  // Chats que atiende la IA con mensajes del cliente que el admin no ha visto (burbujita en "Últimos 30 días")
  const [{ botUnread }] = await db.select({ botUnread: sql<number>`count(*)::int` }).from(chatConversations).where(and(
    inArray(chatConversations.status, ["bot", "closed"]),
    gt(chatConversations.lastMessageAt, new Date(Date.now() - 30 * 24 * 3600 * 1000)),
    sql`EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id = chat_conversations.id AND m.role = 'user' AND m.created_at > COALESCE(chat_conversations.admin_seen_at, 'epoch'::timestamptz))`,
  ));
  return NextResponse.json({ waiting, me: me.id, chats: rows, botUnread });
}
