import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, inArray } from "drizzle-orm";
import { db, categories, orders, orderItems, products, users } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { orderWeightKg, shippingQuoteFor } from "@/lib/envioclick";
import { daneName } from "@/lib/dane";
import { evaluateCoupon } from "@/lib/coupons";
import { buildCheckoutUrl } from "@/lib/wompi";
import { newReference } from "@/lib/orders";
import { sizesOf } from "@/lib/sizes";
import { cleanDedica, DEDICA_MAX, extrasLabel, extrasUnitPrice, offered } from "@/lib/extras";
import { LEGAL_VERSION } from "@/lib/site";
import { rateLimit, waitText } from "@/lib/security";

const schema = z.object({
  items: z.array(z.object({ productId: z.string().max(64), quantity: z.number().int().min(1).max(99), size: z.string().trim().max(10).optional(),
    firma: z.boolean().optional(), dedicatoria: z.string().max(DEDICA_MAX + 50).optional() })).min(1, "El carrito está vacío").max(50, "Demasiados productos en un solo pedido"),
  shipping: z.object({
    name: z.string().trim().max(120).min(3, "Nombre inválido"),
    phone: z.string().trim().max(30).min(7, "Teléfono inválido"),
    documentType: z.string().trim().max(10).min(2),
    documentNumber: z.string().trim().max(30).min(4, "Documento inválido"),
    address: z.string().trim().max(200).min(5, "Dirección inválida"),
    city: z.string().trim().max(80).min(2, "Ciudad inválida"),
    department: z.string().trim().max(80).min(2, "Departamento inválido"),
    country: z.string().trim().max(60).min(2, "País inválido"),
    postalCode: z.string().trim().max(20).optional(),
  }),
  notes: z.string().max(500).optional(),
  coupon: z.string().max(30).optional(),
  saveProfile: z.boolean().optional(),
  acceptLegal: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

  // Máx. 10 pedidos cada 10 minutos por cuenta (evita llenar la tienda de pedidos falsos)
  const rl = await rateLimit(`order:${user.id}`, 10, 600);
  if (rl.limited) return NextResponse.json({ error: `Demasiados pedidos seguidos. Espera ${waitText(rl.retryAfter)}.` }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { items, shipping, notes, saveProfile, coupon, acceptLegal } = parsed.data;
  if (!/^\s*colombia\s*$/i.test(shipping.country)) return NextResponse.json({ error: "Por ahora solo enviamos dentro de Colombia 🇨🇴" }, { status: 400 });
  // Quien aún no aceptó la versión vigente de los Términos y la Política de datos debe hacerlo para comprar
  const needsConsent = !user.privacyAcceptedAt || !user.termsAcceptedAt || user.legalVersion !== LEGAL_VERSION;
  if (needsConsent && !acceptLegal) return NextResponse.json({ error: "Debes aceptar los Términos y condiciones y autorizar el tratamiento de tus datos para hacer tu compra." }, { status: 400 });

  // Precios y stock SIEMPRE desde la base de datos (nunca confiar en el navegador)
  const ids = Array.from(new Set(items.map((i) => i.productId)));
  const dbProducts = await db.select({ p: products, catName: categories.name, catSlug: categories.slug }).from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId)).where(inArray(products.id, ids));
  const lines: { productId: string; name: string; price: number; quantity: number; size: string | null; unitCost: number | null; firma: boolean; dedicatoria: string | null; extrasPrice: number; basePrice: number }[] = [];
  const units = new Map<string, number>();
  const sizeUnits = new Map<string, number>();
  for (const it of items) {
    const row = dbProducts.find((x) => x.p.id === it.productId);
    const p = row?.p;
    if (!row || !p || !p.active) return NextResponse.json({ error: "Un producto de tu carrito ya no está disponible" }, { status: 409 });
    // Talla: obligatoria y válida si el producto la pide
    const sizes = sizesOf({ sizes: p.sizes, category: row.catName, categorySlug: row.catSlug });
    const size = sizes.length ? (it.size ?? "").toUpperCase() : null;
    if (size !== null && !sizes.includes(size)) return NextResponse.json({ error: `Elige una talla válida para “${p.name}” (quítalo del carrito y agrégalo de nuevo).` }, { status: 400 });
    // El stock es por producto: se suman todas sus tallas
    const total = (units.get(p.id) ?? 0) + it.quantity;
    units.set(p.id, total);
    if (p.stock < total) return NextResponse.json({ error: p.stock <= 0 ? `“${p.name}” se agotó. Quítalo del carrito para continuar.` : `No hay suficientes unidades de “${p.name}”. Reduce la cantidad e intenta de nuevo.` }, { status: 409 });
    // Cantidad por talla: cada talla tiene su propio inventario
    if (size && p.sizeStock && Object.keys(p.sizeStock).length) {
      const k = `${p.id}::${size}`;
      const st = (sizeUnits.get(k) ?? 0) + it.quantity;
      sizeUnits.set(k, st);
      const avail = p.sizeStock[size] ?? 0;
      if (avail < st) return NextResponse.json({ error: avail <= 0 ? `La talla ${size} de “${p.name}” se agotó. Quítala del carrito o elige otra talla.` : `Solo quedan ${avail} en talla ${size} de “${p.name}”. Reduce la cantidad e intenta de nuevo.` }, { status: 409 });
    }
    // Firma / dedicatoria: solo si el producto las ofrece hoy; el recargo sale de la base de datos
    const o = offered(p.extras);
    if (it.firma && o.firma === undefined) return NextResponse.json({ error: `“${p.name}” ya no ofrece firma. Desmárcala en el carrito.` }, { status: 409 });
    if (it.dedicatoria !== undefined && o.dedica === undefined) return NextResponse.json({ error: `“${p.name}” ya no ofrece dedicatoria. Desmárcala en el carrito.` }, { status: 409 });
    const dedicatoria = it.dedicatoria !== undefined ? cleanDedica(it.dedicatoria) : null;
    if (it.dedicatoria !== undefined && !dedicatoria) return NextResponse.json({ error: `Escribe el texto de la dedicatoria para “${p.name}” (en el carrito).` }, { status: 400 });
    const sel = { firma: !!it.firma, dedica: dedicatoria };
    const extrasPrice = extrasUnitPrice(o, sel);
    const base = size ? `${p.name} · Talla ${size}` : p.name;
    lines.push({ productId: p.id, name: base + extrasLabel(sel), price: p.price + extrasPrice, basePrice: p.price, quantity: it.quantity, size, unitCost: p.cost ?? null, firma: sel.firma, dedicatoria, extrasPrice });
  }

  const subtotal = lines.reduce((a, l) => a + l.price * l.quantity, 0);
  // Envío: se cotiza aquí otra vez (Envíoclick o tarifa fija); nunca se confía en el precio del navegador
  const weight = await orderWeightKg(lines);
  const sq = await shippingQuoteFor({ city: shipping.city, department: shipping.department, country: shipping.country, address: shipping.address, subtotal, weightKg: weight.kg, dims: weight.dims });
  if (!sq.ok) return NextResponse.json({ error: sq.error }, { status: 400 });
  const shippingCost = sq.cost;
  // Ciudad y departamento con el nombre oficial (el cliente pudo escribir "girardot" o "BOGOTA")
  const official = sq.dane ? daneName(sq.dane) : null;
  if (official) { shipping.city = official.city; shipping.department = official.department; }
  // Cupón (se valida otra vez en el servidor; el descuento no puede venir del navegador)
  let discount = 0;
  let couponCode: string | null = null;
  if (coupon?.trim()) {
    // El cupón descuenta sobre el precio de los productos (no sobre la firma/dedicatoria), igual que en el checkout
    const ev = await evaluateCoupon(coupon, lines.map((l) => ({ ...l, price: l.basePrice })));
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
      shipDane: sq.dane,
      shipQuote: sq.quote,
      notes: notes || null,
    }).returning();
    await trx.insert(orderItems).values(lines.map(({ basePrice: _b, ...l }) => ({ ...l, orderId: o.id })));
    if (saveProfile) await trx.update(users).set(shipping).where(eq(users.id, user.id));
    if (needsConsent) { const now = new Date(); await trx.update(users).set({ termsAcceptedAt: now, privacyAcceptedAt: now, legalVersion: LEGAL_VERSION }).where(eq(users.id, user.id)); }
    return o;
  });

  // Aviso al celular de los administradores: llegó un pedido nuevo (aún sin pagar)
  const { notifyAdmins } = await import("@/lib/push");
  await notifyAdmins({
    title: "🛍️ Nuevo pedido",
    body: `${order.reference} · ${order.shipName} · $${order.total.toLocaleString("es-CO")} · pendiente de pago`,
    url: `/admin/pedidos/${order.id}`, tag: `order-${order.id}`,
  }).catch(() => {});

  // Pago por transferencia (QR / llave): página con el total y el QR, y el bot le pide el comprobante por el chat
  const { sendPaymentInstructions, transferActive, transferPath } = await import("@/lib/transfer");
  if (await transferActive()) {
    await sendPaymentInstructions(order.id).catch((e) => console.error("[transferencia]", e));
    return NextResponse.json({ orderId: order.id, reference: order.reference, checkoutUrl: transferPath(order.id), transfer: true });
  }
  return NextResponse.json({ orderId: order.id, reference: order.reference, checkoutUrl: buildCheckoutUrl(order) });
}
