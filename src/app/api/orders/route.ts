import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, inArray } from "drizzle-orm";
import { db, orders, orderItems, products, users } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { shippingFor } from "@/lib/utils";
import { evaluateCoupon } from "@/lib/coupons";
import { buildCheckoutUrl } from "@/lib/wompi";
import { newReference } from "@/lib/orders";

const schema = z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1).max(99) })).min(1, "El carrito está vacío"),
  shipping: z.object({
    name: z.string().trim().min(3, "Nombre inválido"),
    phone: z.string().trim().min(7, "Teléfono inválido"),
    documentType: z.string().trim().min(2),
    documentNumber: z.string().trim().min(4, "Documento inválido"),
    address: z.string().trim().min(5, "Dirección inválida"),
    city: z.string().trim().min(2, "Ciudad inválida"),
    department: z.string().trim().min(2, "Departamento inválido"),
    country: z.string().trim().min(2, "País inválido"),
    postalCode: z.string().trim().optional(),
  }),
  notes: z.string().max(500).optional(),
  coupon: z.string().max(30).optional(),
  saveProfile: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { items, shipping, notes, saveProfile, coupon } = parsed.data;

  // Precios y stock SIEMPRE desde la base de datos (nunca confiar en el navegador)
  const ids = Array.from(new Set(items.map((i) => i.productId)));
  const dbProducts = await db.select().from(products).where(inArray(products.id, ids));
  const lines: { productId: string; name: string; price: number; quantity: number }[] = [];
  for (const it of items) {
    const p = dbProducts.find((x) => x.id === it.productId);
    if (!p || !p.active) return NextResponse.json({ error: "Un producto de tu carrito ya no está disponible" }, { status: 409 });
    if (p.stock < it.quantity) return NextResponse.json({ error: p.stock <= 0 ? `“${p.name}” se agotó. Quítalo del carrito para continuar.` : `No hay suficientes unidades de “${p.name}”. Reduce la cantidad e intenta de nuevo.` }, { status: 409 });
    lines.push({ productId: p.id, name: p.name, price: p.price, quantity: it.quantity });
  }

  const subtotal = lines.reduce((a, l) => a + l.price * l.quantity, 0);
  const shippingCost = shippingFor(subtotal);
  // Cupón (se valida otra vez en el servidor; el descuento no puede venir del navegador)
  let discount = 0;
  let couponCode: string | null = null;
  if (coupon?.trim()) {
    const ev = await evaluateCoupon(coupon, lines);
    if (!ev.ok) return NextResponse.json({ error: ev.message }, { status: 400 });
    discount = ev.discount;
    couponCode = ev.coupon.code;
  }
  const total = subtotal + shippingCost - discount;
  if (total < 1500) return NextResponse.json({ error: "El valor mínimo de compra es $1.500" }, { status: 400 });

  const order = await db.transaction(async (trx) => {
    const [o] = await trx.insert(orders).values({
      reference: newReference(),
      userId: user.id,
      subtotal, shippingCost, total, discount, couponCode,
      shipName: shipping.name,
      shipEmail: user.email,
      shipPhone: shipping.phone,
      shipDocument: `${shipping.documentType} ${shipping.documentNumber}`,
      shipAddress: shipping.address,
      shipCity: shipping.city,
      shipDepartment: shipping.department,
      shipCountry: shipping.country,
      shipPostalCode: shipping.postalCode || null,
      notes: notes || null,
    }).returning();
    await trx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: o.id })));
    if (saveProfile) await trx.update(users).set(shipping).where(eq(users.id, user.id));
    return o;
  });

  return NextResponse.json({ orderId: order.id, reference: order.reference, checkoutUrl: buildCheckoutUrl(order) });
}
