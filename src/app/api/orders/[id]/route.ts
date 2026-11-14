import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** GET → estado del pedido (la pestaña de la tienda lo consulta mientras el cliente paga en la pestaña de Wompi) */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
  const o = await db.query.orders.findFirst({ where: and(eq(orders.id, params.id), eq(orders.userId, user.id)) });
  if (!o) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  return NextResponse.json({ status: o.status, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod, reference: o.reference, total: o.total });
}
