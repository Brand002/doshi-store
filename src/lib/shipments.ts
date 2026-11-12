import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db, categories, orders, products, settings, shipments, type GuideParty } from "@/db";
import { DEFAULT_SENDER, emptyPackage, emptyParty, makeTracking } from "./guides";

export async function getSender(): Promise<GuideParty> {
  const [row] = await db.select().from(settings).where(eq(settings.key, "guide_sender"));
  return row ? { ...DEFAULT_SENDER, ...(row.value as GuideParty) } : DEFAULT_SENDER;
}

export async function setSender(value: GuideParty) {
  await db.insert(settings).values({ key: "guide_sender", value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

export async function uniqueTracking() {
  for (let i = 0; i < 20; i++) {
    const t = makeTracking();
    const [hit] = await db.select({ id: shipments.id }).from(shipments).where(eq(shipments.tracking, t));
    if (!hit) return t;
  }
  throw new Error("No se pudo generar un número de guía único");
}

type Item = { productId: string | null; name: string; quantity: number };

/**
 * Contenido de la guía agrupado por categoría, sin nombres de producto: "Pines 10, Mugs 3, Camisetas 10".
 * Los productos sin categoría (o ya borrados) se cuentan como "Otros".
 */
export async function contentByCategory(items: Item[]) {
  const ids = [...new Set(items.map((i) => i.productId).filter(Boolean))] as string[];
  const rows = ids.length
    ? await db.select({ id: products.id, cat: categories.name }).from(products).leftJoin(categories, eq(products.categoryId, categories.id)).where(inArray(products.id, ids))
    : [];
  const catOf = new Map(rows.map((r) => [r.id, r.cat]));
  const totals = new Map<string, number>();
  for (const it of items) {
    const cat = (it.productId && catOf.get(it.productId)) || "Otros";
    totals.set(cat, (totals.get(cat) ?? 0) + it.quantity);
  }
  return [...totals].map(([cat, n]) => `${cat} ${n}`).join(", ");
}

/** Formato anterior ("1 Mug Doshi Clásico, 2 Pin…"): sirve para actualizar las guías automáticas viejas */
export const legacyContent = (items: Item[]) => items.map((i) => `${i.quantity} ${i.name}`).join(", ").slice(0, 180);

/** Datos de la guía a partir de un pedido (destinatario = datos de envío del cliente) */
export async function guideDraftFromOrder(orderId: string) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { items: true } });
  if (!o) return null;
  const [docType, ...docRest] = o.shipDocument.split(" ");
  return {
    order: o,
    recipient: emptyParty({
      nombre: o.shipName, doc: docRest.join(" ") || docType, tel: o.shipPhone, email: o.shipEmail,
      dir: o.shipAddress, ciudad: o.shipCity, depto: o.shipDepartment, pais: o.shipCountry || "Colombia", cp: o.shipPostalCode ?? "",
    }),
    pkg: emptyPackage({
      contenido: await contentByCategory(o.items),
      valor: String(o.subtotal),
      piezas: "1",
    }),
    notes: o.notes ?? "",
  };
}

/**
 * Crea la guía de un pedido automáticamente (al pasar a "Alistando" o "Enviado") si aún no tiene una.
 * El peso queda vacío para que el admin lo complete antes de imprimir.
 */
export async function ensureShipmentForOrder(orderId: string) {
  const [existing] = await db.select({ id: shipments.id }).from(shipments).where(eq(shipments.orderId, orderId));
  if (existing) return null;
  const draft = await guideDraftFromOrder(orderId);
  if (!draft) return null;
  const tracking = await uniqueTracking();
  const carrier = draft.order.carrier || "Servientrega";
  const [s] = await db.insert(shipments).values({
    tracking, orderId, carrier, service: "ESTÁNDAR", payment: "contado",
    notes: draft.notes || null, sender: await getSender(), recipient: draft.recipient, pkg: draft.pkg, autoCreated: true,
  }).returning();
  // El número de guía queda en el pedido (el cliente lo ve en "Mi cuenta"), salvo que el admin ya haya puesto otro
  await db.update(orders).set({ trackingNumber: draft.order.trackingNumber || tracking, carrier }).where(eq(orders.id, orderId));
  return s;
}
