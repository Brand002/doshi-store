import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, chatConversations, invoices, orders, type InvoiceData } from "@/db";
import { SITE } from "@/lib/site";
import { addMessage, createConversation } from "@/lib/live-chat";

/** Estados en los que el pedido ya está pagado y tiene comprobante. */
const PAID = new Set(["PAID", "PREPARING", "SHIPPED", "DELIVERED"]);
export const isPaidOrder = (o: { status: string; paidAt: Date | null }) => PAID.has(o.status) && Boolean(o.paidAt);

export const invoicePath = (orderId: string) => `/api/orders/${orderId}/comprobante`;

const METHOD: Record<string, string> = {
  CARD: "Tarjeta", NEQUI: "Nequi", PSE: "PSE", BANCOLOMBIA_TRANSFER: "Transferencia Bancolombia", BANCOLOMBIA_QR: "QR Bancolombia",
  BANCOLOMBIA_COLLECT: "Corresponsal Bancolombia", DAVIPLATA: "Daviplata", SU_PLUS: "SU+ Pay", PCOL: "Puntos Colombia", DEMO: "Pago de prueba",
};
export const paymentLabel = (m: string | null) =>
  m === "TRANSFER" ? "Transferencia (QR / llave Bre-B)" : m === "MANUAL" ? "Pago confirmado por la tienda" : m ? `Wompi · ${METHOD[m] ?? m.replace(/_/g, " ").toLowerCase()}` : "Wompi";

/**
 * Devuelve el comprobante del pedido; si el pedido está pagado y aún no lo tiene, lo crea
 * (con un consecutivo y una copia de los datos de ese momento). Idempotente.
 */
export async function ensureInvoice(orderId: string) {
  const existing = await db.query.invoices.findFirst({ where: eq(invoices.orderId, orderId) });
  if (existing) return existing;
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { items: true } });
  if (!o || !isPaidOrder(o)) return null;

  const data: InvoiceData = {
    reference: o.reference,
    customer: { name: o.shipName, document: o.shipDocument, email: o.shipEmail, phone: o.shipPhone },
    address: { line: o.shipAddress, city: o.shipCity, department: o.shipDepartment, country: o.shipCountry, postalCode: o.shipPostalCode },
    items: o.items.map((i) => ({ name: i.name, size: i.size, quantity: i.quantity, price: i.price })),
    subtotal: o.subtotal,
    discount: o.discount,
    couponCode: o.couponCode,
    shipping: o.shippingCost,
    total: o.total,
    payment: { method: o.paymentMethod, transactionId: o.wompiTransactionId, paidAt: o.paidAt?.toISOString() ?? null },
    seller: { name: SITE.legalName || SITE.name, legalId: SITE.legalId, city: SITE.city, taxNote: SITE.taxNote, email: SITE.supportEmail, site: SITE.url.replace(/^https?:\/\//, "") },
  };
  const year = (o.paidAt ?? new Date()).getFullYear();
  // El número sale del consecutivo: se inserta primero y luego se le pone el número (DS-AAAA-000001)
  const [row] = await db.insert(invoices).values({ orderId: o.id, number: `tmp-${o.id}`, data })
    .onConflictDoNothing({ target: invoices.orderId }).returning();
  if (!row) return db.query.invoices.findFirst({ where: eq(invoices.orderId, orderId) }); // otro proceso lo creó al mismo tiempo
  const [done] = await db.update(invoices).set({ number: `DS-${year}-${String(row.seq).padStart(6, "0")}` })
    .where(eq(invoices.id, row.id)).returning();
  return done;
}

/** Crea el comprobante y se lo envía al cliente por el chat de la tienda (una sola vez por pedido). */
export async function issueAndSendInvoice(orderId: string) {
  const inv = await ensureInvoice(orderId);
  if (!inv) return null;
  // Marca como enviado de forma atómica: si dos procesos llegan a la vez, solo uno envía el mensaje
  const [claimed] = await db.update(invoices).set({ sentAt: new Date() })
    .where(and(eq(invoices.id, inv.id), isNull(invoices.sentAt))).returning();
  if (!claimed) return inv;

  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { user: { columns: { id: true, name: true, email: true } } } });
  if (!o?.user) return inv;
  // Último chat del cliente (o uno nuevo si nunca ha escrito)
  const [last] = await db.select().from(chatConversations).where(eq(chatConversations.userId, o.user.id))
    .orderBy(desc(chatConversations.lastMessageAt)).limit(1);
  const conv = last ?? (await createConversation(o.user));
  const first = o.user.name.split(" ")[0];
  await addMessage(conv.id, "bot",
    `¡Pago aprobado, ${first}! 🎉 Aquí tienes el comprobante de tu pedido **${o.reference}**:\n` +
    `[[pdf:Comprobante ${claimed.number}|${invoicePath(orderId)}]]\n` +
    `También lo encuentras cuando quieras en [Mis pedidos](/cuenta/pedidos/${orderId}).`,
    "Doshi");
  return claimed;
}
