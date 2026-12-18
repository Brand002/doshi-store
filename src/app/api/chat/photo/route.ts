import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, chatConversations, chatPhotos } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { addMessage, createConversation, getConversation, toPublic } from "@/lib/live-chat";
import { clientIp, rateLimit } from "@/lib/security";
import { readUpload } from "@/lib/upload-server";
import { MAX_PHOTO_BYTES, PHOTO_DAYS, cleanupChatPhotos, sniffImage } from "@/lib/chat-photos";
import { notifyAdmins } from "@/lib/push";

export const dynamic = "force-dynamic";

/** POST /api/chat/photo (id, token, file, publish) → el cliente envía una foto por el chat (ej. su pedido recibido). */
export async function POST(req: Request) {
  if ((await rateLimit(`photo:${clientIp(req)}`, 15, 3600)).limited) return NextResponse.json({ error: "Enviaste muchas fotos seguidas. Intenta más tarde." }, { status: 429 });
  const user = await getCurrentUser().catch(() => null);
  const fd = await req.formData().catch(() => null);
  let conv = await getConversation(fd?.get("id"), fd?.get("token"));
  if (conv?.userId && user && conv.userId !== user.id) conv = null;
  if (!conv) {
    if ((await rateLimit(`chatnew:${clientIp(req)}`, 10, 3600)).limited) return NextResponse.json({ error: "Demasiados chats nuevos. Intenta más tarde." }, { status: 429 });
    conv = await createConversation(user ? { id: user.id, name: user.name, email: user.email } : null);
  }
  const up = await readUpload(fd?.get("file") ?? null);
  if (!up) return NextResponse.json({ error: "Adjunta una foto" }, { status: 400 });
  if (up.size > MAX_PHOTO_BYTES) return NextResponse.json({ error: "La foto es muy pesada" }, { status: 400 });
  const mime = sniffImage(up.data);
  if (!mime) return NextResponse.json({ error: "Solo se aceptan fotos (JPG, PNG o WEBP)" }, { status: 400 });
  const canPublish = fd?.get("publish") === "1";

  await cleanupChatPhotos();
  const [photo] = await db.insert(chatPhotos).values({ conversationId: conv.id, mime, data: up.data, size: up.size, canPublish }).returning({ id: chatPhotos.id });
  const out = [await addMessage(conv.id, "user", `📷 Foto${canPublish ? " · autorizo publicarla en redes" : ""}\n[[photo:${photo.id}]]`)];

  // Le llega al asesor: si estaba con el bot, el chat pasa a "esperando asesor"
  if (conv.status !== "waiting" && conv.status !== "active") {
    await db.update(chatConversations).set({ status: "waiting", handoffAt: new Date(), adminId: null, adminName: null, adminSeenAt: null }).where(eq(chatConversations.id, conv.id));
    out.push(await addMessage(conv.id, "bot", `¡Gracias por la foto! 💜 Ya le llegó a un asesor de la tienda; te responderemos aquí mismo. (Por espacio, las fotos se guardan solo ${PHOTO_DAYS} días.)`, "Doshi"));
  }
  const seen = conv.adminSeenAt ? Date.now() - conv.adminSeenAt.getTime() : Infinity;
  if (seen > 60_000) await notifyAdmins({ title: `📷 ${user?.name ?? conv.name} envió una foto`, body: canPublish ? "Autoriza publicarla en redes" : "Ábrela en el chat", url: `/admin/chats?chat=${conv.id}`, tag: `chat-${conv.id}` }).catch(() => {});
  return NextResponse.json({ id: conv.id, token: conv.token, status: conv.status === "active" ? "active" : "waiting", messages: out.map(toPublic) });
}
