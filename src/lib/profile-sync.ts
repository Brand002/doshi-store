import "server-only";
import { and, eq, inArray, isNull, notExists, sql } from "drizzle-orm";
import { db, orders, shipments, chatConversations, type User } from "@/db";

type Profile = Pick<User, "name" | "phone" | "documentType" | "documentNumber" | "address" | "city" | "department" | "country" | "postalCode">;
const same = (a?: string | null, b?: string | null) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/**
 * Cuando el cliente actualiza sus datos, se copian a donde todavía sirven:
 *  - Sus chats (el nombre que ve el asesor).
 *  - Sus pedidos que AÚN NO tienen guía (pendientes, en revisión, pagados o alistando sin guía), solo en los campos
 *    que el pedido tenía iguales a sus datos anteriores (si en un pedido puso otro destinatario o dirección, se respeta).
 *    La dirección solo se actualiza si sigue siendo la misma ciudad (el envío se cotizó para esa ciudad).
 * Los pedidos ya despachados conservan los datos con los que se hizo la guía y el comprobante.
 */
export async function syncProfileToOrders(userId: string, before: Profile, after: Profile) {
  if (!same(before.name, after.name)) {
    await db.update(chatConversations).set({ name: after.name }).where(eq(chatConversations.userId, userId));
  }
  const open = await db.select().from(orders).where(and(
    eq(orders.userId, userId),
    inArray(orders.status, ["PENDING_PAYMENT", "PAYMENT_REVIEW", "PAID", "PREPARING"]),
    isNull(orders.ecOrderId),
    notExists(db.select({ x: sql`1` }).from(shipments).where(eq(shipments.orderId, orders.id))),
  ));
  let updated = 0;
  for (const o of open) {
    const set: Partial<typeof orders.$inferInsert> = {};
    if (same(o.shipName, before.name) && !same(o.shipName, after.name)) set.shipName = after.name;
    if (same(o.shipPhone, before.phone) && after.phone && !same(o.shipPhone, after.phone)) set.shipPhone = after.phone;
    const oldDoc = `${before.documentType ?? ""} ${before.documentNumber ?? ""}`, newDoc = `${after.documentType ?? ""} ${after.documentNumber ?? ""}`;
    if (same(o.shipDocument, oldDoc) && !same(o.shipDocument, newDoc)) set.shipDocument = newDoc;
    const sameCity = same(o.shipCity, after.city) && same(o.shipDepartment, after.department);
    if (sameCity && same(o.shipAddress, before.address) && after.address && !same(o.shipAddress, after.address)) {
      set.shipAddress = after.address;
      if (after.postalCode) set.shipPostalCode = after.postalCode;
    }
    if (Object.keys(set).length) { await db.update(orders).set(set).where(eq(orders.id, o.id)); updated++; }
  }
  return updated;
}
