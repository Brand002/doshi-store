import { NextResponse } from "next/server";
import { z } from "zod";
import { orderWeightKg, shippingQuoteFor } from "@/lib/envioclick";
import { clientIp, rateLimit } from "@/lib/security";

const schema = z.object({
  city: z.string().trim().max(80),
  department: z.string().trim().max(80),
  country: z.string().trim().max(60).optional(),
  address: z.string().trim().max(200).optional(),
  subtotal: z.number().int().min(0).max(100_000_000),
  items: z.array(z.object({ productId: z.string().max(64), quantity: z.number().int().min(1).max(99), size: z.string().trim().max(10).nullish() })).max(50).optional(),
});

/** Cotización del envío para el checkout (el precio definitivo se recalcula al crear el pedido). */
export async function POST(req: Request) {
  const rl = await rateLimit(`shipq:${clientIp(req)}`, 40, 600);
  if (rl.limited) return NextResponse.json({ ok: false, error: "Demasiadas consultas, espera un momento" }, { status: 429 });
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ ok: false, error: "Datos inválidos" }, { status: 400 });
  // Peso del pedido desde la base de datos (el navegador solo dice qué productos y cuántos)
  const weight = p.data.items?.length ? await orderWeightKg(p.data.items) : null;
  const r = await shippingQuoteFor({ ...p.data, weightKg: weight?.kg, dims: weight?.dims });
  if (!r.ok) return NextResponse.json(r);
  return NextResponse.json({ ok: true, cost: r.cost, free: r.free, carrier: r.quote.carrier, days: r.quote.days, source: r.quote.source, weightKg: weight?.kg ?? null });
}
