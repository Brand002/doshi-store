import { NextResponse } from "next/server";
import { z } from "zod";
import { inArray } from "drizzle-orm";
import { db, products } from "@/db";
import { evaluateCoupon } from "@/lib/coupons";
import { clientIp, rateLimit, waitText } from "@/lib/security";

export const dynamic = "force-dynamic";

const body = z.object({ code: z.string().max(30), items: z.array(z.object({ productId: z.string().max(64), quantity: z.number().int().min(1).max(99) })).max(50) });

/** POST /api/coupons → revisa un cupón contra el carrito (precios desde la base de datos) */
export async function POST(req: Request) {
  // Máx. 15 pruebas de cupón cada 10 minutos por conexión (evita adivinar códigos)
  const rl = await rateLimit(`coupon:${clientIp(req)}`, 15, 600);
  if (rl.limited) return NextResponse.json({ ok: false, message: `Demasiados intentos. Espera ${waitText(rl.retryAfter)}.` }, { status: 429 });
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ ok: false, message: "Datos inválidos" }, { status: 400 });
  const ids = [...new Set(p.data.items.map((i) => i.productId))];
  const rows = ids.length ? await db.select({ id: products.id, price: products.price }).from(products).where(inArray(products.id, ids)) : [];
  const lines = p.data.items.flatMap((i) => { const r = rows.find((x) => x.id === i.productId); return r ? [{ productId: i.productId, price: r.price, quantity: i.quantity }] : []; });
  const ev = await evaluateCoupon(p.data.code, lines);
  return NextResponse.json(ev.ok ? { ok: true, code: ev.coupon.code, discount: ev.discount, message: ev.message } : { ok: false, message: ev.message });
}
