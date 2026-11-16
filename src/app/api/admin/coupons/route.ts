import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db, categories, coupons, agentActions } from "@/db";
import { adminOr401 } from "@/lib/agent/guard";
import { couponInput, executeAction, describeCoupon } from "@/lib/agent/actions";

export const dynamic = "force-dynamic";

export async function GET() {
  const g = await adminOr401(); if (g.error) return g.error;
  const rows = await db.select({ c: coupons, cat: categories.name }).from(coupons).leftJoin(categories, eq(categories.id, coupons.categoryId)).orderBy(desc(coupons.createdAt));
  const cats = await db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(categories.position);
  return NextResponse.json({ coupons: rows.map((r) => ({ ...r.c, categoryName: r.cat })), categories: cats });
}

/** POST → crear (manual, con las mismas reglas que el agente), activar/desactivar o borrar */
export async function POST(req: Request) {
  const g = await adminOr401(); if (g.error) return g.error;
  const raw = await req.json().catch(() => null);
  if (raw?.action === "toggle" || raw?.action === "delete") {
    const id = String(raw.id ?? "");
    if (raw.action === "delete") await db.delete(coupons).where(eq(coupons.id, id));
    else {
      const [c] = await db.select().from(coupons).where(eq(coupons.id, id));
      if (c) await db.update(coupons).set({ active: !c.active }).where(eq(coupons.id, id));
    }
    return NextResponse.json({ ok: true });
  }
  const p = couponInput.safeParse(raw?.coupon);
  if (!p.success) return NextResponse.json({ error: p.error.issues[0].message }, { status: 400 });
  try {
    const summary = await describeCoupon(p.data);
    const [a] = await db.insert(agentActions).values({ type: "create_coupon", payload: p.data, summary }).returning();
    const r = await executeAction(a.id, g.me.name);
    return r.ok ? NextResponse.json({ ok: true, result: r.result }) : NextResponse.json({ error: r.result }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
