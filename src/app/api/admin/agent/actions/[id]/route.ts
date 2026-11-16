import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, agentActions } from "@/db";
import { adminOr401 } from "@/lib/agent/guard";
import { executeAction } from "@/lib/agent/actions";

export const dynamic = "force-dynamic";

/** POST → el admin confirma o descarta una acción propuesta por el agente */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const g = await adminOr401(); if (g.error) return g.error;
  const p = z.object({ decision: z.enum(["confirm", "discard"]) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Decisión inválida" }, { status: 400 });
  if (p.data.decision === "discard") {
    await db.update(agentActions).set({ status: "discarded", decidedAt: new Date() }).where(eq(agentActions.id, params.id));
    return NextResponse.json({ ok: true, status: "discarded" });
  }
  try {
    const r = await executeAction(params.id, g.me.name);
    return NextResponse.json({ ok: r.ok, status: r.ok ? "done" : "failed", result: r.result });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 });
  }
}
