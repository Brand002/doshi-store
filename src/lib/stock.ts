import "server-only";
import { invalidateMemo } from "./memo";
import { eq, sql } from "drizzle-orm";
import { db, products } from "@/db";

type Trx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Suma (sign=1) o resta (sign=-1) unidades al inventario. Si el producto lleva cantidad por talla, también a esa talla. */
export async function moveStock(trx: Trx, items: { productId: string | null; quantity: number; size?: string | null }[], sign: 1 | -1) {
  for (const it of items) {
    if (!it.productId) continue;
    const d = sign * it.quantity;
    const size = (it.size ?? "").toUpperCase();
    await trx.update(products).set({
      stock: sql`GREATEST(${products.stock} + ${d}, 0)`,
      ...(size
        ? { sizeStock: sql`CASE WHEN ${products.sizeStock} ? ${size}
              THEN jsonb_set(${products.sizeStock}, ARRAY[${size}]::text[], to_jsonb(GREATEST(COALESCE((${products.sizeStock}->>${size})::int, 0) + ${d}, 0)))
              ELSE ${products.sizeStock} END` }
        : {}),
    }).where(eq(products.id, it.productId));
  }
  invalidateMemo(); // el inventario cambió: la tienda debe verlo
}
