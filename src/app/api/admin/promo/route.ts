import { NextResponse } from "next/server";
import { invalidateMemo } from "@/lib/memo";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminOr401 } from "@/lib/agent/guard";
import { getPromoBar, setPromoBar } from "@/lib/promo";

export const dynamic = "force-dynamic";

export async function GET() {
  const g = await adminOr401(); if (g.error) return g.error;
  return NextResponse.json({ promo: await getPromoBar() });
}

const body = z.object({
  text: z.string().trim().max(120),
  active: z.boolean(),
  link: z.string().regex(/^(\/[^\s]*)?$/, "El enlace debe empezar por /").optional().nullable(),
  endsAt: z.string().optional().nullable(),
  style: z.enum(["doshi", "pink", "dark"]).optional(),
});

export async function POST(req: Request) {
  const g = await adminOr401(); if (g.error) return g.error;
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0].message }, { status: 400 });
  if (p.data.active && p.data.text.length < 5) return NextResponse.json({ error: "Escribe el texto de la barra" }, { status: 400 });
  await setPromoBar({ ...p.data, link: p.data.link || null, endsAt: p.data.endsAt ? new Date(`${p.data.endsAt}T23:59:59-05:00`).toISOString() : null });
  invalidateMemo(); revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
