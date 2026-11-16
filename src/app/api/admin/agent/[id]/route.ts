import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, agentConversations } from "@/db";
import { adminOr401 } from "@/lib/agent/guard";
import { conversationMessages } from "@/lib/agent/runtime";

export const dynamic = "force-dynamic";

async function mine(id: string, adminId: string) {
  const [c] = await db.select().from(agentConversations).where(and(eq(agentConversations.id, id), eq(agentConversations.adminId, adminId)));
  return c;
}

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const g = await adminOr401(); if (g.error) return g.error;
  if (!(await mine(params.id, g.me.id))) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  const { msgs, actions } = await conversationMessages(params.id);
  return NextResponse.json({ conversationId: params.id, messages: msgs, actions });
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const g = await adminOr401(); if (g.error) return g.error;
  if (!(await mine(params.id, g.me.id))) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  await db.delete(agentConversations).where(eq(agentConversations.id, params.id));
  return NextResponse.json({ ok: true });
}
