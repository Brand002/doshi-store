import "server-only";
import webpush from "web-push";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { db, chatConversations, orders, pushSubscriptions, settings, users } from "@/db";

/**
 * Notificaciones al celular de los administradores (Web Push, gratis).
 * Las llaves VAPID se crean solas la primera vez y se guardan en la base de datos (tabla settings),
 * así no hay que configurar nada en Vercel.
 */
type Keys = { publicKey: string; privateKey: string };
const g = globalThis as unknown as { __vapid?: Promise<Keys> };

export function getVapidKeys(): Promise<Keys> {
  g.__vapid ??= (async () => {
    if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
      return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
    }
    const [row] = await db.select().from(settings).where(eq(settings.key, "vapid_keys"));
    if (row) return row.value as Keys;
    const keys = webpush.generateVAPIDKeys();
    await db.insert(settings).values({ key: "vapid_keys", value: keys }).onConflictDoNothing();
    const [saved] = await db.select().from(settings).where(eq(settings.key, "vapid_keys")); // por si otra instancia la creó primero
    return (saved?.value as Keys) ?? keys;
  })().catch((e) => { g.__vapid = undefined; throw e; });
  return g.__vapid;
}

export type PushPayload = { title: string; body: string; url: string; tag?: string; badge?: number };

/**
 * Número para el ícono de la app (barra de tareas / celular): pedidos pagados por alistar
 * + chats esperando asesor + chats en atención con mensajes del cliente sin leer.
 */
/** Chats que necesitan que el admin los mire: esperando o en atención, y nunca abiertos o con mensajes del cliente sin leer.
 *  Al abrir el chat (o responder) se marca como visto y deja de contar. */
export const chatsNeedingAttention = sql`${chatConversations.status} IN ('waiting', 'active') AND (
  ${chatConversations.adminSeenAt} IS NULL OR EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id = chat_conversations.id
    AND m.role = 'user' AND m.created_at > chat_conversations.admin_seen_at))`;

export async function getAdminBadge() {
  const [[{ toPrepare }], [{ waiting }], [{ unread }]] = await Promise.all([
    db.select({ toPrepare: count() }).from(orders).where(eq(orders.status, "PAID")),
    db.select({ waiting: count() }).from(chatConversations).where(eq(chatConversations.status, "waiting")),
    db.select({ unread: count() }).from(chatConversations).where(chatsNeedingAttention),
  ]);
  return { toPrepare, waiting, unread, total: toPrepare + unread };
}

async function send(subs: (typeof pushSubscriptions.$inferSelect)[], payload: PushPayload) {
  if (!subs.length) return { sent: 0 };
  const keys = await getVapidKeys();
  webpush.setVapidDetails(`mailto:${process.env.PUSH_CONTACT_EMAIL || "atencion_cliente@gmail.com"}`, keys.publicKey, keys.privateKey);
  const dead: string[] = [];
  let sent = 0;
  await Promise.allSettled(
    subs.map(async (s) => {
      let status: string;
      try {
        const r = await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 24, urgency: "high", timeout: 8000 });
        status = String(r.statusCode);
        sent++;
      } catch (e) {
        const err = e as { statusCode?: number; body?: string; message?: string };
        status = `${err.statusCode ?? "ERR"} ${(err.body || err.message || "").slice(0, 120)}`;
        if (err.statusCode === 404 || err.statusCode === 410) dead.push(s.id); // el celular ya no acepta: se borra
        else console.error("[push] error", status);
      }
      await db.update(pushSubscriptions).set({ lastStatus: status, lastSentAt: new Date() }).where(eq(pushSubscriptions.id, s.id)).catch(() => {});
    }),
  );
  if (dead.length) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, dead));
  return { sent };
}

/** Envía la notificación a todos los administradores activos que la activaron. Nunca lanza error. */
export async function notifyAdmins(payload: PushPayload) {
  try {
    payload = { ...payload, badge: (await getAdminBadge().catch(() => null))?.total };
    const subs = await db.select({ s: pushSubscriptions }).from(pushSubscriptions)
      .innerJoin(users, eq(users.id, pushSubscriptions.userId))
      .where(and(eq(users.role, "ADMIN"), eq(users.disabled, false)));
    return await send(subs.map((r) => r.s), payload);
  } catch (e) {
    console.error("[push] no se pudo notificar", e);
    return { sent: 0 };
  }
}

export async function notifyUser(userId: string, payload: PushPayload) {
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  return send(subs, payload);
}
