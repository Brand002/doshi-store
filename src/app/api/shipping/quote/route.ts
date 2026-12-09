import { NextResponse } from "next/server";
import { z } from "zod";
import { shippingQuoteFor } from "@/lib/envioclick";
import { clientIp, rateLimit } from "@/lib/security";

const schema = z.object({
  city: z.string().trim().max(80),
  department: z.string().trim().max(80),
  country: z.string().trim().max(60).optional(),
  address: z.string().trim().max(200).optional(),
  subtotal: z.number().int().min(0).max(100_000_000),
});

/** Cotización del envío para el checkout (el precio definitivo se recalcula al crear el pedido). */
export async function POST(req: Request) {
  const rl = await rateLimit(`shipq:${clientIp(req)}`, 40, 600);
  if (rl.limited) return NextResponse.json({ ok: false, error: "Demasiadas consultas, espera un momento" }, { status: 429 });
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ ok: false, error: "Datos inválidos" }, { status: 400 });
  const r = await shippingQuoteFor(p.data);
  if (!r.ok) return NextResponse.json(r);
  return NextResponse.json({ ok: true, cost: r.cost, free: r.free, carrier: r.quote.carrier, days: r.quote.days, source: r.quote.source });
}
