import "server-only";
import { invalidateMemo, memo } from "./memo";
import { moveStock } from "./stock";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, chatConversations, orderItems, orders, paymentProofs, products, settings } from "@/db";
import { addMessage, createConversation } from "@/lib/live-chat";
import { formatCOP } from "@/lib/utils";

/* Pago por transferencia: el cliente paga a la llave / QR de la tienda (Bre-B, Nequi, Bancolombia…),
   envía el comprobante (en la página de pago o por el chat) y un administrador lo aprueba o rechaza. */

export type PaymentMode = "transfer" | "both" | "wompi";
export type TransferSettings = {
  mode: PaymentMode; // transfer = solo QR/llave · both = QR/llave + Wompi de respaldo · wompi = solo Wompi
  keyLabel: string; // ej. "Llave Bre-B", "Nequi"
  key: string; // ej. "@doshistore" o "3001234567"
  holder: string; // titular de la cuenta
  bank: string; // entidad donde llega el dinero
  instructions: string; // texto extra para el cliente
};
export const TRANSFER_DEFAULTS: TransferSettings = { mode: "transfer", keyLabel: "Llave Bre-B", key: "", holder: "", bank: "", instructions: "" };

export async function getTransferSettings(): Promise<TransferSettings & { hasQr: boolean; ready: boolean }> {
  return memo("transfer", transferSettingsDb);
}
async function transferSettingsDb(): Promise<TransferSettings & { hasQr: boolean; ready: boolean }> {
  const rows = await db.select().from(settings).where(inArray(settings.key, ["payments", "payments_qr"])).catch(() => []);
  const v = (rows.find((r) => r.key === "payments")?.value ?? {}) as Partial<TransferSettings>;
  const s = { ...TRANSFER_DEFAULTS, ...v };
  const hasQr = Boolean((rows.find((r) => r.key === "payments_qr")?.value as { data?: string } | undefined)?.data);
  return { ...s, hasQr, ready: hasQr || Boolean(s.key.trim()) };
}

export async function saveTransferSettings(s: TransferSettings) {
  await db.insert(settings).values({ key: "payments", value: s })
    .onConflictDoUpdate({ target: settings.key, set: { value: s, updatedAt: new Date() } });
  invalidateMemo();
}

export async function getTransferQr(): Promise<{ mime: string; data: Buffer } | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, "payments_qr")).catch(() => []);
  const v = row?.value as { mime?: string; data?: string } | undefined;
  return v?.data && v.mime ? { mime: v.mime, data: Buffer.from(v.data, "base64") } : null;
}

export async function saveTransferQr(qr: { mime: string; data: Buffer } | null) {
  invalidateMemo();
  if (!qr) { await db.delete(settings).where(eq(settings.key, "payments_qr")); return; }
  const value = { mime: qr.mime, data: qr.data.toString("base64"), v: Date.now() };
  await db.insert(settings).values({ key: "payments_qr", value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
  invalidateMemo();
}

/** ¿Los pedidos nuevos se pagan por transferencia? (si falta la llave y el QR, se usa Wompi) */
/** ¿Los clientes pueden pagar con Wompi? (no, si la tienda está en "Solo transferencia" con QR o llave configurados).
 *  Las páginas usan esto para no mencionar Wompi, PSE ni tarjetas cuando solo se cobra por transferencia. */
export async function wompiOffered() {
  const s = await getTransferSettings();
  return s.mode !== "transfer" || !s.ready;
}

export async function transferActive() {
  const s = await getTransferSettings();
  return s.mode !== "wompi" && s.ready;
}

export const transferPath = (orderId: string) => `/transferencia/${orderId}`;

/** Último chat del cliente (o uno nuevo) para escribirle como Doshi. */
async function customerChat(userId: string) {
  const [last] = await db.select().from(chatConversations).where(eq(chatConversations.userId, userId))
    .orderBy(desc(chatConversations.lastMessageAt)).limit(1);
  if (last) return last;
  const o = await db.query.users.findFirst({ where: (u, { eq: e }) => e(u.id, userId), columns: { id: true, name: true, email: true } });
  return o ? createConversation(o) : null;
}

/** Mensaje del bot al crear el pedido: total, cómo pagar y que envíe el comprobante. */
export async function sendPaymentInstructions(orderId: string) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o) return;
  const s = await getTransferSettings();
  const conv = await customerChat(o.userId);
  if (!conv) return;
  const first = o.shipName.split(" ")[0];
  await addMessage(conv.id, "bot",
    `¡Hola, ${first}! 🐾 Tu pedido **${o.reference}** quedó creado.\n` +
    `Para pagarlo transfiere **${formatCOP(o.total)}** ${s.key ? `a **${s.key}** (${s.keyLabel})` : "con el código QR"}${s.key && s.hasQr ? " o escanea el QR" : ""} desde la app de tu banco o billetera.\n` +
    `Luego **envíame aquí la foto o captura del comprobante** con el botón 📎, o súbelo en la [página de pago](${transferPath(o.id)}). Apenas lo verifiquemos empezamos a alistar tu pedido.`,
    "Doshi");
}

const SNIFF: [string, (b: Buffer) => boolean][] = [
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["image/png", (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ["image/webp", (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP"],
  ["application/pdf", (b) => b.subarray(0, 5).toString("latin1") === "%PDF-"],
];
/** Tipo real del archivo (por su contenido, no por lo que diga el navegador). */
export const sniffProof = (b: Buffer) => SNIFF.find(([, t]) => t(b))?.[0] ?? null;
export const MAX_PROOF_BYTES = 10 * 1024 * 1024; // las fotos llegan ya reducidas; esto aplica sobre todo a los PDF

/** Guarda el comprobante, pasa el pedido a "Pago en revisión" y avisa a los administradores. */
export async function submitProof(orderId: string, file: { mime: string; data: Buffer }, source: "web" | "chat") {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o) throw new Error("Pedido no encontrado");
  if (o.status !== "PENDING_PAYMENT" && o.status !== "PAYMENT_REVIEW" && o.status !== "CANCELLED") throw new Error("Este pedido ya está pagado.");
  const pending = await db.select({ id: paymentProofs.id }).from(paymentProofs).where(and(eq(paymentProofs.orderId, orderId), eq(paymentProofs.status, "pending")));
  if (pending.length >= 5) throw new Error("Ya enviaste varios comprobantes. Espera a que los revisemos.");
  const [proof] = await db.insert(paymentProofs).values({ orderId, data: file.data, mime: file.mime, source }).returning({ id: paymentProofs.id });
  await db.update(orders).set({ status: "PAYMENT_REVIEW", paymentStatus: "IN_REVIEW", paymentMethod: "TRANSFER" }).where(eq(orders.id, orderId));
  const { notifyAdmins } = await import("@/lib/push");
  await notifyAdmins({ title: "🧾 Comprobante por revisar", body: `${o.reference} · ${o.shipName} · ${formatCOP(o.total)}`, url: `/admin/pedidos/${o.id}`, tag: `proof-${o.id}` }).catch(() => {});
  return { proofId: proof.id, order: o };
}

/** El admin confirma que el dinero llegó: pedido pagado, inventario descontado y comprobante de compra al cliente. */
export async function approveTransfer(orderId: string, adminName: string) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o) throw new Error("Pedido no encontrado");
  if (o.status !== "PENDING_PAYMENT" && o.status !== "PAYMENT_REVIEW" && o.status !== "CANCELLED") return o;
  const updated = await db.transaction(async (trx) => {
    const [u] = await trx.update(orders)
      .set({ status: "PAID", paymentStatus: "APPROVED", paymentMethod: "TRANSFER", paidAt: new Date(), stockDiscounted: true })
      .where(and(eq(orders.id, orderId), inArray(orders.status, ["PENDING_PAYMENT", "PAYMENT_REVIEW", "CANCELLED"])))
      .returning();
    if (!u) return null;
    if (!o.stockDiscounted) {
      const items = await trx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      await moveStock(trx, items, -1);
    }
    await trx.update(paymentProofs).set({ status: "approved", reviewedBy: adminName, reviewedAt: new Date() })
      .where(and(eq(paymentProofs.orderId, orderId), eq(paymentProofs.status, "pending")));
    return u;
  });
  if (!updated) return o;
  if (updated.couponCode) { const { countCouponUse } = await import("@/lib/coupons"); await countCouponUse(updated.couponCode).catch(() => {}); }
  // El comprobante de compra (PDF) se crea y se le envía por el chat con el mensaje de "¡Pago aprobado!"
  const { issueAndSendInvoice } = await import("@/lib/invoices");
  await issueAndSendInvoice(orderId).catch((e) => console.error("[comprobante]", e));
  return updated;
}

/** El admin rechaza el comprobante: el pedido vuelve a "Pendiente de pago" y el bot le explica al cliente. */
export async function rejectTransfer(orderId: string, adminName: string, reason: string) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o || o.status !== "PAYMENT_REVIEW") return;
  await db.update(paymentProofs).set({ status: "rejected", reviewNote: reason, reviewedBy: adminName, reviewedAt: new Date() })
    .where(and(eq(paymentProofs.orderId, orderId), eq(paymentProofs.status, "pending")));
  await db.update(orders).set({ status: "PENDING_PAYMENT", paymentStatus: "REJECTED" }).where(eq(orders.id, orderId));
  const conv = await customerChat(o.userId);
  if (conv) await addMessage(conv.id, "bot",
    `No pudimos confirmar el pago de tu pedido **${o.reference}** 😿.\nMotivo: ${reason}\n` +
    `Revisa que hayas transferido **${formatCOP(o.total)}** y vuelve a enviarme el comprobante con el botón 📎 o en la [página de pago](${transferPath(o.id)}). Si necesitas ayuda, pide un asesor. [ASESOR]`,
    "Doshi");
}

/** Pedido del cliente que está esperando su comprobante (el más reciente). */
export async function pendingTransferOrder(userId: string) {
  const [o] = await db.select().from(orders)
    .where(and(eq(orders.userId, userId), inArray(orders.status, ["PENDING_PAYMENT", "PAYMENT_REVIEW"])))
    .orderBy(desc(orders.createdAt)).limit(1);
  return o ?? null;
}
