import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { db, products } from "@/db";
import { offered } from "@/lib/extras";

/** Firma / dedicatoria vigentes de los productos del carrito (precio por unidad; 0 = gratis) */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50);
  if (!ids.length) return NextResponse.json({});
  const rows = await db.select({ id: products.id, extras: products.extras }).from(products).where(inArray(products.id, ids));
  const out: Record<string, ReturnType<typeof offered> | null> = {};
  for (const id of ids) {
    const r = rows.find((x) => x.id === id);
    const o = offered(r?.extras);
    out[id] = o.firma === undefined && o.dedica === undefined ? null : o;
  }
  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
