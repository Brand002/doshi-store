import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { requireUser } from "@/lib/auth";
import { isDemoPayments } from "@/lib/wompi";
import { formatCOP } from "@/lib/utils";
import { PayForm } from "./pay-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pagar pedido" };

export default async function PayPage({ params }: { params: { id: string } }) {
  const user = await requireUser(`/pagar/${params.id}`);
  const order = await db.query.orders.findFirst({ where: and(eq(orders.id, params.id), eq(orders.userId, user.id)), with: { items: true } });
  if (!order) notFound();
  if (order.status !== "PENDING_PAYMENT" && order.status !== "CANCELLED") redirect(`/cuenta/pedidos/${order.id}`);
  if (isDemoPayments()) redirect(`/pago-demo?ref=${encodeURIComponent(order.reference)}`);
  const docParts = order.shipDocument.split(" ");

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_340px]">
      <section className="card p-5 sm:p-7">
        <h1 className="text-2xl font-black text-doshi-950">💳 Pagar pedido</h1>
        <p className="mb-5 text-sm text-gray-500">Pago seguro procesado por <b>Wompi</b> (Bancolombia). Elige cómo quieres pagar.</p>
        <PayForm
          orderId={order.id}
          total={order.total}
          defaultDocType={docParts.length > 1 ? docParts[0] : "CC"}
          defaultDoc={docParts.length > 1 ? docParts.slice(1).join("") : docParts[0]}
          defaultPhone={order.shipPhone.replace(/\D/g, "").slice(-10)}
          defaultName={order.shipName}
          pendingTx={order.paymentStatus === "PENDING" ? order.wompiTransactionId : null}
        />
      </section>

      <aside className="card h-fit space-y-3 p-5 text-sm">
        <h2 className="font-black text-doshi-950">Resumen</h2>
        <ul className="space-y-1 text-gray-600">
          {order.items.map((i) => <li key={i.id} className="flex justify-between gap-2"><span>{i.quantity} × {i.name}</span><span>{formatCOP(i.price * i.quantity)}</span></li>)}
        </ul>
        <div className="space-y-1 border-t pt-3">
          <p className="flex justify-between text-gray-600"><span>Subtotal</span><span>{formatCOP(order.subtotal)}</span></p>
          <p className="flex justify-between text-gray-600"><span>Envío</span><span>{order.shippingCost ? formatCOP(order.shippingCost) : "Gratis"}</span></p>
          {order.discount > 0 && <p className="flex justify-between text-emerald-700"><span>Descuento ({order.couponCode})</span><span>−{formatCOP(order.discount)}</span></p>}
          <p className="flex justify-between text-lg font-black text-doshi-950"><span>Total</span><span>{formatCOP(order.total)}</span></p>
        </div>
        <p className="text-xs text-gray-400">Pedido {order.reference}</p>
      </aside>
    </div>
  );
}
