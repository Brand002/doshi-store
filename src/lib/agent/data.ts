import "server-only";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db, categories, coupons, orderItems, orders, products } from "@/db";
import { formatCOP } from "@/lib/utils";

/* Consultas de datos que usan las herramientas del agente (solo lectura). */

const PAID = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"] as const;
const since = (dias: number) => new Date(Date.now() - dias * 86400_000);

export async function salesSummary(dias: number) {
  const from = since(dias);
  const [tot] = await db.select({ n: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${orders.total}),0)::int`, desc: sql<number>`coalesce(sum(${orders.discount}),0)::int` })
    .from(orders).where(and(inArray(orders.status, [...PAID]), gte(orders.createdAt, from)));
  const top = await db.select({ name: orderItems.name, qty: sql<number>`sum(${orderItems.quantity})::int`, revenue: sql<number>`sum(${orderItems.quantity} * ${orderItems.price})::int` })
    .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(inArray(orders.status, [...PAID]), gte(orders.createdAt, from)))
    .groupBy(orderItems.name).orderBy(desc(sql`sum(${orderItems.quantity})`)).limit(10);
  const byCat = await db.select({ cat: sql<string>`coalesce(${categories.name}, 'Sin categoría')`, qty: sql<number>`sum(${orderItems.quantity})::int` })
    .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId))
    .leftJoin(products, eq(products.id, orderItems.productId)).leftJoin(categories, eq(categories.id, products.categoryId))
    .where(and(inArray(orders.status, [...PAID]), gte(orders.createdAt, from)))
    .groupBy(sql`coalesce(${categories.name}, 'Sin categoría')`).orderBy(desc(sql`sum(${orderItems.quantity})`));
  const [pend] = await db.select({ n: sql<number>`count(*)::int` }).from(orders).where(and(eq(orders.status, "PENDING_PAYMENT"), gte(orders.createdAt, from)));
  return {
    periodo_dias: dias,
    pedidos_pagados: tot.n,
    ventas: formatCOP(tot.total),
    ticket_promedio: tot.n ? formatCOP(Math.round(tot.total / tot.n)) : "—",
    descuentos_dados: formatCOP(tot.desc),
    pedidos_sin_pagar: pend.n,
    mas_vendidos: top.map((t) => ({ producto: t.name, unidades: t.qty, ingresos: formatCOP(t.revenue) })),
    unidades_por_categoria: byCat,
  };
}

export async function productList(opts: { categoria?: string; orden?: string; limite?: number }) {
  const from = since(30);
  const sold = db.select({ pid: orderItems.productId, qty: sql<number>`sum(${orderItems.quantity})::int`.as("qty") })
    .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(inArray(orders.status, [...PAID]), gte(orders.createdAt, from))).groupBy(orderItems.productId).as("sold");
  const rows = await db.select({
    id: products.id, name: products.name, slug: products.slug, price: products.price, stock: products.stock, active: products.active,
    createdAt: products.createdAt, restockedAt: products.restockedAt, imageMime: products.imageMime, imageUrl: products.imageUrl, updatedAt: products.updatedAt,
    category: categories.name, sold30: sql<number>`coalesce(${sold.qty}, 0)::int`,
  }).from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .leftJoin(sold, eq(sold.pid, products.id))
    .where(eq(products.active, true));
  let list = rows;
  if (opts.categoria) {
    const q = opts.categoria.toLowerCase();
    list = list.filter((r) => (r.category ?? "").toLowerCase().includes(q) || q.includes((r.category ?? "~").toLowerCase()));
  }
  const o = opts.orden ?? "mas_vendidos";
  list.sort((a, b) =>
    o === "menos_vendidos" ? a.sold30 - b.sold30 || b.stock - a.stock
    : o === "stock_alto" ? b.stock - a.stock
    : o === "nuevos" ? +new Date(b.restockedAt ?? b.createdAt) - +new Date(a.restockedAt ?? a.createdAt)
    : o === "precio" ? a.price - b.price
    : b.sold30 - a.sold30);
  return list.slice(0, Math.min(opts.limite ?? 15, 40)).map((r) => ({
    slug: r.slug, nombre: r.name, categoria: r.category ?? "Sin categoría", precio: formatCOP(r.price), precio_num: r.price,
    stock: r.stock, vendidos_30_dias: r.sold30, creado: r.createdAt.toISOString().slice(0, 10), repuesto: r.restockedAt?.toISOString().slice(0, 10) ?? null,
    enlace: `/producto/${r.slug}`,
  }));
}

export async function productBySlug(slug: string) {
  const [p] = await db.select({ id: products.id, name: products.name, slug: products.slug, price: products.price, imageMime: products.imageMime, imageUrl: products.imageUrl, updatedAt: products.updatedAt, category: categories.name })
    .from(products).leftJoin(categories, eq(categories.id, products.categoryId)).where(eq(products.slug, slug));
  return p ?? null;
}

export async function categoryList() {
  return db.select({ id: categories.id, nombre: categories.name, productos: sql<number>`(select count(*)::int from products p where p.category_id = ${categories.id} and p.active)` })
    .from(categories).orderBy(categories.position);
}

export async function couponList() {
  const rows = await db.select({ c: coupons, cat: categories.name }).from(coupons).leftJoin(categories, eq(categories.id, coupons.categoryId)).orderBy(desc(coupons.createdAt)).limit(30);
  const now = Date.now();
  return rows.map(({ c, cat }) => ({
    codigo: c.code, tipo: c.type === "percent" ? `${c.value}%` : formatCOP(c.value), categoria: cat ?? "toda la tienda",
    minimo: c.minSubtotal ? formatCOP(c.minSubtotal) : "sin mínimo", usos: `${c.uses}${c.maxUses ? `/${c.maxUses}` : ""}`,
    vence: c.endsAt?.toISOString().slice(0, 10) ?? "sin fecha",
    estado: !c.active ? "inactivo" : c.endsAt && c.endsAt.getTime() < now ? "vencido" : "activo",
  }));
}

/* Fechas comerciales de Colombia (se calculan para el año que corresponda) */
function nthWeekday(year: number, month: number, weekday: number, n: number) {
  const d = new Date(Date.UTC(year, month, 1));
  const shift = (weekday - d.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(year, month, 1 + shift + (n - 1) * 7));
}
function lastWeekday(year: number, month: number, weekday: number) {
  const d = new Date(Date.UTC(year, month + 1, 0));
  return new Date(Date.UTC(year, month, d.getUTCDate() - ((d.getUTCDay() - weekday + 7) % 7)));
}
export function specialDates(fromISO?: string, dias = 60) {
  const from = fromISO ? new Date(fromISO) : new Date();
  const to = new Date(from.getTime() + dias * 86400_000);
  const out: { fecha: string; nombre: string; idea: string }[] = [];
  for (const y of [from.getUTCFullYear(), from.getUTCFullYear() + 1]) {
    const list: [Date, string, string][] = [
      [new Date(Date.UTC(y, 0, 6)), "Día de Reyes / regreso de vacaciones", "Rebajas de inicio de año"],
      [nthWeekday(y, 0, 1, 3), "Regreso a clases", "Stickers, pines y botones para morrales y cuadernos"],
      [new Date(Date.UTC(y, 1, 14)), "San Valentín", "Regalos en pareja: mugs y llaveros"],
      [new Date(Date.UTC(y, 1, 20)), "Día Internacional del Gato (20 feb, en algunos países)", "Doshi es un gatito: contenido temático"],
      [new Date(Date.UTC(y, 2, 8)), "Día de la Mujer", "Detalles para regalar"],
      [lastWeekday(y, 3, 6), "Día del Niño (último sábado de abril)", "Peluches y stickers"],
      [nthWeekday(y, 4, 0, 2), "Día de la Madre (2º domingo de mayo)", "Mugs personalizados para mamá"],
      [nthWeekday(y, 5, 0, 3), "Día del Padre (3er domingo de junio)", "Mugs y camisetas"],
      [new Date(Date.UTC(y, 5, 20)), "Vacaciones de mitad de año", "Envíos y combos"],
      [new Date(Date.UTC(y, 7, 8)), "Día Internacional del Gato (8 de agosto)", "La fecha ideal de Doshi 🐱"],
      [nthWeekday(y, 8, 6, 3), "Amor y Amistad (3er sábado de septiembre, Colombia)", "La fecha de regalos más fuerte del año en Colombia"],
      [new Date(Date.UTC(y, 9, 31)), "Halloween / Día de los niños", "Doshi disfrazado, stickers de temporada"],
      [nthWeekday(y, 10, 5, 4), "Black Friday", "Descuentos fuertes por tiempo limitado"],
      [new Date(nthWeekday(y, 10, 5, 4).getTime() + 3 * 86400_000), "Cyber Monday", "Promos solo online"],
      [new Date(Date.UTC(y, 11, 7)), "Día de las Velitas", "Inicio de temporada navideña"],
      [new Date(Date.UTC(y, 11, 16)), "Novenas de aguinaldos", "Regalos de intercambio y amigo secreto"],
      [new Date(Date.UTC(y, 11, 24)), "Nochebuena / Navidad", "Últimos días de envío, regalos"],
      [new Date(Date.UTC(y, 11, 31)), "Fin de año", "Agradecimiento a clientes"],
    ];
    for (const [d, n, idea] of list) if (d >= new Date(from.getTime() - 86400_000) && d <= to) out.push({ fecha: d.toISOString().slice(0, 10), nombre: n, idea });
  }
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
