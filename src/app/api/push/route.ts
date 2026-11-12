import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, pushSubscriptions } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getVapidKeys, notifyUser } from "@/lib/push";

export const dynamic = "force-dynamic";

async function admin() {
  const me = await getCurrentUser();
  return me && me.role === "ADMIN" ? me : null;
}

/** GET → llave pública para suscribirse (y si este dispositivo ya está suscrito, con ?endpoint=) */
export async function GET(req: Request) {
  const me = await admin();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { publicKey } = await getVapidKeys();
  const endpoint = new URL(req.url).searchParams.get("endpoint");
  let subscribed = false;
  if (endpoint) {
    const [row] = await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions)
      .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, me.id)));
    subscribed = Boolean(row);
  }
  return NextResponse.json({ publicKey, subscribed });
}

const sub = z.object({ endpoint: z.string().url().max(1000), keys: z.object({ p256dh: z.string().max(300), auth: z.string().max(100) }) });
const body = z.object({ action: z.enum(["subscribe", "unsubscribe", "test"]), subscription: sub.optional() });

export async function POST(req: Request) {
  const me = await admin();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  const { action, subscription } = parsed.data;

  if (action === "test") {
    const r = await notifyUser(me.id, { title: "🔔 Notificaciones activas", body: "Así te avisaremos de pedidos pagados y clientes que piden un asesor.", url: "/admin", tag: "test" });
    return NextResponse.json({ ok: r.sent > 0, sent: r.sent });
  }
  if (!subscription) return NextResponse.json({ error: "Falta la suscripción" }, { status: 400 });

  if (action === "unsubscribe") {
    await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, subscription.endpoint), eq(pushSubscriptions.userId, me.id)));
    return NextResponse.json({ ok: true });
  }
  await db.insert(pushSubscriptions)
    .values({ userId: me.id, endpoint: subscription.endpoint, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth, userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: me.id, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth } });
  return NextResponse.json({ ok: true });
}
