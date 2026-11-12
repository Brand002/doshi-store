import "server-only";
import { and, asc, eq, gt } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db, chatConversations, chatMessages, type ChatConversation, type ChatRole } from "@/db";

export type PublicMsg = { id: string; role: ChatRole; content: string; authorName: string | null; createdAt: string };

export const toPublic = (m: typeof chatMessages.$inferSelect): PublicMsg => ({
  id: m.id, role: m.role, content: m.content, authorName: m.authorName, createdAt: m.createdAt.toISOString(),
});

/** Busca la conversación del cliente validando su token secreto. */
export async function getConversation(id: unknown, token: unknown): Promise<ChatConversation | null> {
  if (typeof id !== "string" || typeof token !== "string" || !id || !token) return null;
  const [c] = await db.select().from(chatConversations).where(and(eq(chatConversations.id, id), eq(chatConversations.token, token)));
  return c ?? null;
}

export async function createConversation(user: { id: string; name: string; email: string } | null) {
  const [c] = await db.insert(chatConversations).values({
    token: randomBytes(24).toString("base64url"),
    userId: user?.id ?? null,
    name: user?.name ?? `Visitante ${Math.floor(1000 + Math.random() * 9000)}`,
    email: user?.email ?? null,
  }).returning();
  return c;
}

export async function addMessage(conversationId: string, role: ChatRole, content: string, authorName: string | null = null) {
  const [m] = await db.insert(chatMessages).values({ conversationId, role, content, authorName }).returning();
  await db.update(chatConversations).set({ lastMessageAt: m.createdAt }).where(eq(chatConversations.id, conversationId));
  return m;
}

export async function messagesAfter(conversationId: string, after?: string | null) {
  const d = after ? new Date(after) : null;
  return db.select().from(chatMessages)
    .where(and(eq(chatMessages.conversationId, conversationId), d && !isNaN(+d) ? gt(chatMessages.createdAt, d) : undefined))
    .orderBy(asc(chatMessages.createdAt))
    .limit(200);
}
