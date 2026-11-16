import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { db, coupons, products, categories, type Coupon } from "@/db";
import { formatCOP } from "@/lib/utils";

export const normalizeCode = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");
export const CODE_RE = /^[A-Z0-9_-]{3,20}$/;

type Line = { productId: string; price: number; quantity: number };

export function couponLabel(c: Pick<Coupon, "type" | "value">) {
  return c.type === "percent" ? `${c.value}% de descuento` : `${formatCOP(c.value)} de descuento`;
}

/** Valida un cupón contra un carrito y calcula el descuento (en COP, sin envío). */
export async function evaluateCoupon(rawCode: string, lines: Line[]): Promise<{ ok: true; coupon: Coupon; discount: number; message: string } | { ok: false; message: string }> {
  const code = normalizeCode(rawCode);
  if (!CODE_RE.test(code)) return { ok: false, message: "Código de cupón inválido" };
  const [c] = await db.select().from(coupons).where(eq(coupons.code, code));
  const now = Date.now();
  if (!c || !c.active) return { ok: false, message: "Ese cupón no existe o ya no está activo" };
  if (c.startsAt && c.startsAt.getTime() > now) return { ok: false, message: "Ese cupón todavía no está vigente" };
  if (c.endsAt && c.endsAt.getTime() < now) return { ok: false, message: "Ese cupón ya venció" };
  if (c.maxUses != null && c.uses >= c.maxUses) return { ok: false, message: "Ese cupón ya alcanzó su límite de usos" };

  let base = lines.reduce((a, l) => a + l.price * l.quantity, 0);
  if (base < c.minSubtotal) return { ok: false, message: `Este cupón aplica en compras desde ${formatCOP(c.minSubtotal)}` };
  if (c.categoryId) {
    const ids = lines.map((l) => l.productId);
    const rows = ids.length ? await db.select({ id: products.id, cat: products.categoryId }).from(products).where(inArray(products.id, ids)) : [];
    const inCat = new Set(rows.filter((r) => r.cat === c.categoryId).map((r) => r.id));
    base = lines.filter((l) => inCat.has(l.productId)).reduce((a, l) => a + l.price * l.quantity, 0);
    if (base <= 0) {
      const [cat] = await db.select({ name: categories.name }).from(categories).where(eq(categories.id, c.categoryId));
      return { ok: false, message: `Este cupón solo aplica a productos de ${cat?.name ?? "otra categoría"}` };
    }
  }
  const discount = Math.min(base, c.type === "percent" ? Math.round((base * c.value) / 100) : c.value);
  return { ok: true, coupon: c, discount, message: `Cupón ${c.code}: ${couponLabel(c)} (−${formatCOP(discount)})` };
}

/** Suma un uso cuando el pedido queda PAGADO */
export async function countCouponUse(code: string | null) {
  if (!code) return;
  await db.update(coupons).set({ uses: sql`${coupons.uses} + 1` }).where(eq(coupons.code, code));
}
