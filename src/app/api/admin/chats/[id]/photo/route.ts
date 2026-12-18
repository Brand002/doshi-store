import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, chatConversations, chatPhotos } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { addMessage, toPublic } from "@/lib/live-chat";
import { readUpload } from "@/lib/upload-server";
import { MAX_PHOTO_BYTES, cleanupChatPhotos, sniffImage } from "@/lib/chat-photos";
import { rateLimit } from "@/lib/security";
import { chatNoticeMail, sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

/** POST /api/admin/chats/:id/photo (file) → el asesor le envía una foto al cliente. Se borra a los 5 días o al eliminar el chat. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await getCurrentUser();
  if (!me || me.role !== "ADMIN") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const conv = await db.query.chatConversations.findFirst({ where: eq(chatConversations.id, params.id) });
  if (!conv) return NextResponse.json({ error: "No existe" }, { status: 404 });
  const fd = await req.formData().catch(() => null);
  const up = await readUpload(fd?.get("file") ?? null);
  if (!up) return NextResponse.json({ error: "Adjunta una foto" }, { status: 400 });
  if (up.size > MAX_PHOTO_BYTES) return NextResponse.json({ error: "La foto es muy pesada" }, { status: 400 });
  const mime = sniffImage(up.data);
  if (!mime) return NextResponse.json({ error: "Solo fotos JPG, PNG o WEBP" }, { status: 400 });

  await cleanupChatPhotos();
  const first = me.name.split(" ")[0] || "Asesor";
  // Enviar una foto también toma el chat (igual que responder)
  if (conv.status !== "active" || conv.adminId !== me.id) {
    await db.update(chatConversations).set({ status: "active", adminId: me.id, adminName: first, handoffAt: conv.handoffAt ?? new Date() }).where(eq(chatConversations.id, conv.id));
    await addMessage(conv.id, "system", `${first} se unió al chat 👋`);
  }
  const [photo] = await db.insert(chatPhotos).values({ conversationId: conv.id, mime, data: up.data, size: up.size }).returning({ id: chatPhotos.id });
  const caption = String(fd?.get("caption") ?? "").trim().slice(0, 500);
  const m = await addMessage(conv.id, "admin", `${caption || "📷 Foto"}\n[[photo:${photo.id}]]`, first);
  await db.update(chatConversations).set({ adminSeenAt: new Date() }).where(eq(chatConversations.id, conv.id));
  if (conv.userId && conv.email && !(await rateLimit(`chatmail:${conv.id}`, 1, 1800)).limited) {
    sendMail({ to: conv.email, name: conv.name, ...chatNoticeMail(conv.name, first, `${caption ? caption + " " : ""}(te envió una foto 📷)`) }).catch(() => {});
  }
  return NextResponse.json({ ok: true, message: toPublic(m) });
}
