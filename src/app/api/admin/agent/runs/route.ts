import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db, agentRuns } from "@/db";
import { adminOr401 } from "@/lib/agent/guard";

export const dynamic = "force-dynamic";

/** GET → historial paso a paso del agente (traces) */
export async function GET() {
  const g = await adminOr401(); if (g.error) return g.error;
  const runs = await db.select().from(agentRuns).orderBy(desc(agentRuns.createdAt)).limit(60);
  return NextResponse.json({ runs });
}
