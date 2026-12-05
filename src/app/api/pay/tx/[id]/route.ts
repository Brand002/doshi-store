import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { orderReferenceOf } from "@/lib/orders";
import { getCurrentUser } from "@/lib/auth";
import { applyTransaction } from "@/lib/wompi";
import { getTransaction } from "@/lib/wompi-api";

export const dynamic = "force-dynamic";

/** GET → estado de una transacción (la pantalla de pago lo consulta cada pocos segundos) */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
  const tx = await getTransaction(params.id);
  if (!tx) return NextResponse.json({ error: "Transacción no encontrada" }, { status: 404 });
  const order = await db.query.orders.findFirst({ where: eq(orders.reference, orderReferenceOf(tx.reference)) });
  if (!order || order.userId !== user.id) return NextResponse.json({ error: "Transacción no encontrada" }, { status: 404 });
  if (tx.status !== "PENDING") {
    await applyTransaction({ id: tx.id, reference: tx.reference, status: tx.status as "APPROVED", amount_in_cents: tx.amount_in_cents, currency: tx.currency, payment_method_type: tx.method ?? undefined });
  }
  return NextResponse.json({ status: tx.status, message: tx.statusMessage, asyncUrl: tx.asyncUrl, orderId: order.id });
}
