"use server";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, orders, chatConversations } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { addMessage, createConversation } from "@/lib/live-chat";

/**
 * Abre (o crea) el chat con el cliente de un pedido y lo deja "en atención" por este admin,
 * así el cliente ve los mensajes del asesor la próxima vez que entra a la tienda (y le llega un correo).
 */
export async function openOrderChatAction(fd: FormData) {
  const me = await requireAdmin();
  const orderId = String(fd.get("orderId") ?? "").slice(0, 64);
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { user: { columns: { id: true, name: true, email: true } } } });
  if (!o?.user) redirect("/admin/pedidos");
  const [last] = await db.select().from(chatConversations).where(eq(chatConversations.userId, o.user.id))
    .orderBy(desc(chatConversations.lastMessageAt)).limit(1);
  const conv = last ?? (await createConversation(o.user));
  const first = me.name.split(" ")[0] || "Asesor";
  if (conv.status !== "active" || conv.adminId !== me.id) {
    await db.update(chatConversations)
      .set({ status: "active", adminId: me.id, adminName: first, adminSeenAt: new Date(), handoffAt: conv.handoffAt ?? new Date() })
      .where(eq(chatConversations.id, conv.id));
    await addMessage(conv.id, "system", `${first} de Doshi Store te escribe sobre tu pedido ${o.reference} 👋`);
    const { notifyChatTaken } = await import("@/lib/mail");
    await notifyChatTaken(conv, first).catch(() => {});
  }
  redirect(`/admin/chats?chat=${conv.id}`);
}
