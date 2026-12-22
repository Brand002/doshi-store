import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq, inArray, and } from "drizzle-orm";
import { db, chatConversations, chatMessages } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { askGemini, buildSystemPrompt, chatbotEnabled, resolveShipTag, type ChatMsg } from "@/lib/chatbot";
import { addMessage, createConversation, getConversation, messagesAfter, toPublic } from "@/lib/live-chat";
import { SITE } from "@/lib/site";
import { notifyAdmins } from "@/lib/push";
import { clientIp, rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

// Límite sencillo por IP (en memoria, por instancia): evita abusos y que se agote la cuota gratis de Gemini
const hits = new Map<string, number[]>();
function limited(ip: string, max = 12) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}
const botPings = new Map<string, number>(); // última notificación por chat con la IA
const ipOf = (req: Request) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";

const fallback = `Por ahora no puedo responder automáticamente 😿. Puedes hablar con un asesor con el botón de abajo, o revisar [Ayuda](/ayuda). [ASESOR]`;

/** GET /api/chat?id=&token=&after= → estado de la conversación y mensajes nuevos (el widget lo consulta cada pocos segundos cuando hay un asesor). */
export async function GET(req: Request) {
  const u = new URL(req.url);
  // ?mine=1 → último chat del cliente que inició sesión (ahí le llegan, por ejemplo, sus comprobantes de compra)
  if (u.searchParams.get("mine")) {
    const user = await getCurrentUser().catch(() => null);
    if (!user) return NextResponse.json({ conversation: null });
    const [c] = await db.select().from(chatConversations).where(eq(chatConversations.userId, user.id)).orderBy(desc(chatConversations.lastMessageAt)).limit(1);
    if (!c) return NextResponse.json({ conversation: null });
    const msgs = await messagesAfter(c.id, null);
    return NextResponse.json({ conversation: { id: c.id, token: c.token }, status: c.status, adminName: c.adminName, messages: msgs.map(toPublic) });
  }
  const conv = await getConversation(u.searchParams.get("id"), u.searchParams.get("token"));
  if (!conv) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const msgs = await messagesAfter(conv.id, u.searchParams.get("after"));
  // ids de todos los mensajes: el chat quita los que el asesor haya eliminado
  const ids = (await db.select({ id: chatMessages.id }).from(chatMessages).where(eq(chatMessages.conversationId, conv.id))).map((r) => r.id);
  return NextResponse.json({ status: conv.status, adminName: conv.adminName, messages: msgs.map(toPublic), ids });
}

const postBody = z.object({
  id: z.string().max(64).optional(),
  token: z.string().max(100).optional(),
  action: z.enum(["message", "handoff", "end"]).default("message"),
  message: z.string().trim().max(1000).optional(),
});

/** POST /api/chat → enviar mensaje, pedir asesor ("handoff") o terminar la atención con el asesor ("end"). */
export async function POST(req: Request) {
  const parsed = postBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Mensaje inválido" }, { status: 400 });
  const { action, message } = parsed.data;
  if (limited(ipOf(req), 20) || (await rateLimit(`chat:${clientIp(req)}`, 30, 60)).limited) return NextResponse.json({ error: "Vas muy rápido 😅. Espera un momento y vuelve a escribirme." }, { status: 429 });

  const user = await getCurrentUser().catch(() => null);
  let conv = await getConversation(parsed.data.id, parsed.data.token);
  if (!conv) {
    if (action !== "message" && action !== "handoff") return NextResponse.json({ error: "not_found" }, { status: 404 });
    // Máx. 10 chats nuevos por hora por conexión (evita llenar la base de datos)
    if ((await rateLimit(`chatnew:${clientIp(req)}`, 10, 3600)).limited) return NextResponse.json({ error: "Demasiados chats nuevos. Intenta más tarde." }, { status: 429 });
    conv = await createConversation(user ? { id: user.id, name: user.name, email: user.email } : null);
  } else if (user && !conv.userId) {
    // El visitante inició sesión después: se asocia el chat a su cuenta
    await db.update(chatConversations).set({ userId: user.id, name: user.name, email: user.email }).where(eq(chatConversations.id, conv.id));
  }
  const base = { id: conv.id, token: conv.token };

  /* ── Pedir un asesor ── */
  if (action === "handoff") {
    if (conv.status !== "waiting" && conv.status !== "active") {
      await db.update(chatConversations).set({ status: "waiting", handoffAt: new Date(), adminId: null, adminName: null, adminSeenAt: null }).where(eq(chatConversations.id, conv.id));
      await addMessage(conv.id, "system", `Te estamos conectando con un asesor 🙋. Escribe aquí tu consulta y te responderemos en este mismo chat (${SITE.supportHours}).`);
      await notifyAdmins({ title: "💬 Cliente pide un asesor", body: `${user?.name ?? conv.name} quiere hablar con un asesor`, url: `/admin/chats?chat=${conv.id}`, tag: `chat-${conv.id}` });
    }
    return NextResponse.json({ ...base, status: "waiting" });
  }

  /* ── Terminar la atención con el asesor y volver al bot ── */
  if (action === "end") {
    if (conv.status === "waiting" || conv.status === "active") {
      await db.update(chatConversations).set({ status: "closed" }).where(eq(chatConversations.id, conv.id));
      await addMessage(conv.id, "system", "Terminaste la conversación con el asesor. Si necesitas algo más, aquí sigue Doshi 🐾.");
    }
    return NextResponse.json({ ...base, status: "closed" });
  }

  /* ── Mensaje del cliente ── */
  if (!message) return NextResponse.json({ error: "Mensaje vacío" }, { status: 400 });
  const userMsg = await addMessage(conv.id, "user", message);

  // Con un asesor (o esperándolo): no responde la IA, el mensaje le llega al administrador
  if (conv.status === "waiting" || conv.status === "active") {
    // Aviso al celular solo si ningún admin tiene el chat abierto en este momento
    const seen = conv.adminSeenAt ? Date.now() - conv.adminSeenAt.getTime() : Infinity;
    if (seen > 60_000) await notifyAdmins({ title: `💬 ${conv.name}`, body: message.slice(0, 140), url: `/admin/chats?chat=${conv.id}`, tag: `chat-${conv.id}` });
    return NextResponse.json({ ...base, status: conv.status, messages: [toPublic(userMsg)] });
  }
  // Aviso al celular cuando un cliente le escribe a la IA: el primero de la conversación y luego máx. uno cada 5 min
  // (y no si un admin tiene el chat abierto). La notificación se reemplaza (mismo tag), no se acumulan.
  {
    const seen = conv.adminSeenAt ? Date.now() - conv.adminSeenAt.getTime() : Infinity;
    const last = botPings.get(conv.id) ?? 0;
    if (seen > 60_000 && Date.now() - last > 5 * 60_000) {
      botPings.set(conv.id, Date.now());
      if (botPings.size > 2000) botPings.clear();
      const who = user?.name ?? conv.name;
      notifyAdmins({ title: `🤖 ${who} escribe (lo atiende la IA)`, body: message.slice(0, 140), url: `/admin/chats?chat=${conv.id}`, tag: `chat-${conv.id}` }).catch(() => {});
    }
  }
  if (conv.status === "closed") await db.update(chatConversations).set({ status: "bot" }).where(eq(chatConversations.id, conv.id));

  let reply: string;
  if (!chatbotEnabled()) reply = fallback;
  else if (limited(`ai:${ipOf(req)}`) || (await rateLimit(`chatai:${clientIp(req)}`, 15, 60)).limited) reply = "Vas muy rápido 😅. Espera un momento y vuelve a escribirme.";
  else {
    try {
      // Historial reciente de esta conversación (cliente, bot y asesor) para que la IA tenga contexto
      const recent = await db.select().from(chatMessages)
        .where(and(eq(chatMessages.conversationId, conv.id), inArray(chatMessages.role, ["user", "bot", "admin"])))
        .orderBy(desc(chatMessages.createdAt)).limit(12);
      let history: ChatMsg[] = recent.reverse().map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content.replace(/\s*\[ASESOR\]\s*$/, "").replace(/\[\[pdf:([^|\]]+)\|[^\]]+\]\]/g, "(archivo adjunto: $1, PDF)").replace(/\[\[proof:[^\]]+\]\]/g, "(adjuntó el comprobante de pago)") }));
      while (history.length && history[0].role !== "user") history = history.slice(1);
      const system = await buildSystemPrompt(user ? { id: user.id, name: user.name } : null);
      reply = await askGemini(system, history);
      reply = await resolveShipTag(reply, user?.city ?? null); // [[cotizar:Ciudad|Depto]] → valor real del envío
    } catch (e) {
      console.error("[chatbot]", e);
      reply = user?.role === "ADMIN"
        ? `Tuve un problema para responder.\n\nDetalle técnico (solo lo ve el admin): ${String((e as Error).message).slice(0, 400)}`
        : `Tuve un problema para responder. Si quieres, te conecto con un asesor. [ASESOR]`;
    }
  }
  const botMsg = await addMessage(conv.id, "bot", reply.slice(0, 4000));
  return NextResponse.json({ ...base, status: "bot", messages: [toPublic(userMsg), toPublic(botMsg)] });
}
