import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db, agentConversations, agentMessages } from "@/db";
import { adminOr401 } from "@/lib/agent/guard";
import { conversationMessages, runAgent, titleFrom } from "@/lib/agent/runtime";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // el agente puede tardar varios segundos (varias llamadas a la IA)

/** GET → conversaciones del admin */
export async function GET() {
  const g = await adminOr401(); if (g.error) return g.error;
  const rows = await db.select().from(agentConversations).where(eq(agentConversations.adminId, g.me.id)).orderBy(desc(agentConversations.updatedAt)).limit(50);
  return NextResponse.json({ conversations: rows });
}

const body = z.object({ conversationId: z.string().nullish(), message: z.string().trim().min(1).max(2000) });

/** POST → envía un mensaje al agente y devuelve la conversación actualizada */
export async function POST(req: Request) {
  const g = await adminOr401(); if (g.error) return g.error;
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Escribe un mensaje (máx. 2000 caracteres)" }, { status: 400 });

  let convId = p.data.conversationId;
  if (convId) {
    const [c] = await db.select({ id: agentConversations.id }).from(agentConversations).where(and(eq(agentConversations.id, convId), eq(agentConversations.adminId, g.me.id)));
    if (!c) return NextResponse.json({ error: "Conversación no encontrada" }, { status: 404 });
  } else {
    const [c] = await db.insert(agentConversations).values({ adminId: g.me.id, title: titleFrom(p.data.message) }).returning();
    convId = c.id;
  }

  await db.insert(agentMessages).values({ conversationId: convId, role: "user", content: p.data.message });
  const r = await runAgent({ conversationId: convId, input: p.data.message, adminName: g.me.name });
  await db.insert(agentMessages).values({ conversationId: convId, role: "assistant", content: r.text, agent: r.agent, attachments: r.attachments, runId: r.runId });
  await db.update(agentConversations).set({ updatedAt: new Date() }).where(eq(agentConversations.id, convId));

  const { msgs, actions } = await conversationMessages(convId);
  return NextResponse.json({ conversationId: convId, messages: msgs, actions });
}
