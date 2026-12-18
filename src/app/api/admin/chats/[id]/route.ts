import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db, chatConversations, chatMessages, chatPhotos } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { addMessage, messagesAfter, toPublic } from "@/lib/live-chat";
import { STATUS_LABEL, formatCOP } from "@/lib/utils";
import { rateLimit } from "@/lib/security";
import { chatNoticeMail, sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

async function admin() {
  const me = await getCurrentUser();
  return me && me.role === "ADMIN" ? me : null;
}

/** GET → conversación + mensajes (desde ?after=) + pedidos recientes del cliente si tiene cuenta. */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const me = await admin();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const conv = await db.query.chatConversations.findFirst({ where: eq(chatConversations.id, params.id) });
  if (!conv) return NextResponse.json({ error: "No existe" }, { status: 404 });
  const after = new URL(req.url).searchParams.get("after");
  const msgs = await messagesAfter(conv.id, after);
  // Abrir (o tener abierto) el chat lo marca como leído: se quita el número de mensajes nuevos y el aviso
  await db.update(chatConversations).set({ adminSeenAt: new Date() }).where(eq(chatConversations.id, conv.id));
  let orders: { reference: string; status: string; total: string; id: string }[] = [];
  if (!after && conv.userId) {
    const rows = await db.query.orders.findMany({ where: (o, { eq }) => eq(o.userId, conv.userId!), orderBy: (o, { desc }) => desc(o.createdAt), limit: 5 });
    orders = rows.map((o) => ({ id: o.id, reference: o.reference, status: STATUS_LABEL[o.status] ?? o.status, total: formatCOP(o.total) }));
  }
  const { token: _t, ...safe } = conv;
  return NextResponse.json({ conversation: safe, messages: msgs.map(toPublic), orders });
}

const body = z.object({ action: z.enum(["reply", "take", "close", "delete", "deleteMessage"]), message: z.string().trim().max(2000).optional(), messageId: z.string().max(64).optional() });

/** POST → responder, tomar el chat, cerrarlo (vuelve el bot) o eliminarlo. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await admin();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  const conv = await db.query.chatConversations.findFirst({ where: eq(chatConversations.id, params.id) });
  if (!conv) return NextResponse.json({ error: "No existe" }, { status: 404 });
  const { action, message } = parsed.data;
  const firstName = me.name.split(" ")[0] || "Asesor";

  if (action === "deleteMessage") {
    if (!parsed.data.messageId) return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });
    const [m] = await db.delete(chatMessages).where(and(eq(chatMessages.id, parsed.data.messageId), eq(chatMessages.conversationId, conv.id))).returning();
    const photos = m ? [...m.content.matchAll(/\[\[photo:([\w-]{1,64})\]\]/g)].map((x) => x[1]) : [];
    if (photos.length) await db.delete(chatPhotos).where(and(inArray(chatPhotos.id, photos), eq(chatPhotos.conversationId, conv.id)));
    return NextResponse.json({ ok: true });
  }

  if (action === "delete") {
    await db.delete(chatConversations).where(eq(chatConversations.id, conv.id));
    return NextResponse.json({ ok: true });
  }

  if (action === "close") {
    if (conv.status === "waiting" || conv.status === "active") {
      await db.update(chatConversations).set({ status: "closed" }).where(eq(chatConversations.id, conv.id));
      await addMessage(conv.id, "system", `${firstName} cerró la conversación. ¡Gracias por escribirnos! Si necesitas algo más, aquí sigue Doshi 🐾.`);
    }
    return NextResponse.json({ ok: true });
  }

  // Tomar (o responder, que también toma) el chat
  const taking = conv.status !== "active" || conv.adminId !== me.id;
  if (taking) {
    await db.update(chatConversations)
      .set({ status: "active", adminId: me.id, adminName: firstName, adminSeenAt: new Date(), handoffAt: conv.handoffAt ?? new Date() })
      .where(eq(chatConversations.id, conv.id));
    await addMessage(conv.id, "system", `${firstName} se unió al chat 👋`);
  }
  if (action === "reply") {
    if (!message) return NextResponse.json({ error: "Mensaje vacío" }, { status: 400 });
    const m = await addMessage(conv.id, "admin", message, firstName);
    await db.update(chatConversations).set({ adminSeenAt: new Date() }).where(eq(chatConversations.id, conv.id));
    // Aviso por correo al cliente (si tiene cuenta), como mucho 1 cada 30 min por chat para no llenarle el buzón
    if (conv.userId && conv.email && !(await rateLimit(`chatmail:${conv.id}`, 1, 1800)).limited) {
      const mail = chatNoticeMail(conv.name, firstName, message);
      sendMail({ to: conv.email, name: conv.name, ...mail }).catch(() => {});
    }
    return NextResponse.json({ ok: true, message: toPublic(m) });
  }
  return NextResponse.json({ ok: true });
}
