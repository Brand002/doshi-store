// Reintentar el pago de un pedido pendiente/cancelado: genera una referencia nueva (Wompi exige referencias únicas).
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { buildCheckoutUrl, isDemoPayments } from "@/lib/wompi";
import { newReference } from "@/lib/orders";

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
  const order = await db.query.orders.findFirst({ where: and(eq(orders.id, params.id), eq(orders.userId, user.id)) });
  if (!order) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  if (order.status !== "PENDING_PAYMENT" && order.status !== "CANCELLED")
    return NextResponse.json({ error: "Este pedido ya fue pagado" }, { status: 409 });

  // Hay un pago en proceso (PSE, efectivo en corresponsal…): no se genera otro para no perderlo
  if (order.paymentStatus === "PENDING") return NextResponse.json({ error: "Ya tienes un pago en proceso para este pedido. Si pagaste en un corresponsal o por PSE, espera la confirmación." }, { status: 409 });
  // Aún no hubo ningún intento: se reabre la misma pantalla de pago con la misma referencia
  if (order.status === "PENDING_PAYMENT" && !order.wompiTransactionId && !order.paymentStatus) return NextResponse.json({ checkoutUrl: buildCheckoutUrl(order) });

  // Con el pago propio (/pagar) la referencia nueva se genera solo si el intento anterior falló (evita perder un PSE en proceso)
  if (!isDemoPayments() && process.env.WOMPI_CUSTOM_CHECKOUT === "true") return NextResponse.json({ checkoutUrl: `/pagar/${order.id}` });

  const [updated] = await db.update(orders)
    .set({ reference: newReference(), status: "PENDING_PAYMENT", paymentStatus: null, wompiTransactionId: null })
    .where(eq(orders.id, order.id)).returning();
  return NextResponse.json({ checkoutUrl: buildCheckoutUrl(updated) });
}
