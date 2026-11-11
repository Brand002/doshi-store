import "server-only";
import { eq } from "drizzle-orm";
import { db, orders, settings, shipments, type GuideParty } from "@/db";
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
      contenido: o.items.map((i) => `${i.quantity} ${i.name}`).join(", ").slice(0, 180),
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
