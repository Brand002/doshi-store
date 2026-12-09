// Reintentar el pago de un pedido pendiente/cancelado (Wompi exige referencias únicas: cada intento lleva su propio sufijo).
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { buildCheckoutUrl, isDemoPayments } from "@/lib/wompi";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
  const order = await db.query.orders.findFirst({ where: and(eq(orders.id, params.id), eq(orders.userId, user.id)) });
  if (!order) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });

  // Pago por transferencia: se vuelve a la página con el QR (salvo que el cliente elija Wompi y esté permitido)
  const { getTransferSettings, transferPath } = await import("@/lib/transfer");
  const t = await getTransferSettings();
  const wantsWompi = new URL(req.url).searchParams.get("metodo") === "wompi" && t.mode === "both";
  if (order.status === "PAYMENT_REVIEW") return NextResponse.json({ checkoutUrl: transferPath(order.id), transfer: true });
  if (t.mode !== "wompi" && t.ready && !wantsWompi && (order.status === "PENDING_PAYMENT" || order.status === "CANCELLED")) {
    if (order.status === "CANCELLED") await db.update(orders).set({ status: "PENDING_PAYMENT", paymentStatus: null }).where(eq(orders.id, order.id));
    return NextResponse.json({ checkoutUrl: transferPath(order.id), transfer: true });
  }
  if (order.status !== "PENDING_PAYMENT" && order.status !== "CANCELLED")
    return NextResponse.json({ error: "Este pedido ya fue pagado" }, { status: 409 });

  // Hay un pago en proceso (PSE, efectivo en corresponsal…): no se genera otro para no perderlo
  if (order.paymentStatus === "PENDING") return NextResponse.json({ error: "Ya tienes un pago en proceso para este pedido. Si pagaste en un corresponsal o por PSE, espera la confirmación." }, { status: 409 });
  // Con el pago propio (/pagar) la referencia nueva se genera solo si el intento anterior falló (evita perder un PSE en proceso)
  if (!isDemoPayments() && process.env.WOMPI_CUSTOM_CHECKOUT === "true") return NextResponse.json({ checkoutUrl: `/pagar/${order.id}` });

  // Pantalla de pago de Wompi: cada vez que se abre usa una referencia de intento nueva (el número de pedido no cambia)
  const [updated] = order.status === "CANCELLED"
    ? await db.update(orders).set({ status: "PENDING_PAYMENT", paymentStatus: null, wompiTransactionId: null }).where(eq(orders.id, order.id)).returning()
    : [order];
  return NextResponse.json({ checkoutUrl: buildCheckoutUrl(updated) });
}
