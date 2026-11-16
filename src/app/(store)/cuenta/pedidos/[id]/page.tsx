import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { requireUser } from "@/lib/auth";
import { formatCOP, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { PayAgainButton } from "@/components/pay-again-button";
import { OrderTimeline } from "@/components/order-timeline";

export const dynamic = "force-dynamic";

export default async function MyOrderPage({ params }: { params: { id: string } }) {
  const user = await requireUser("/cuenta");
  const o = await db.query.orders.findFirst({ where: and(eq(orders.id, params.id), eq(orders.userId, user.id)), with: { items: true } });
  if (!o) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/cuenta" className="text-sm font-semibold text-doshi-700">← Mis pedidos</Link>
      <div className="card space-y-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-xl font-black">{o.reference}</h1><p className="text-sm text-gray-500">{formatDate(o.createdAt)}</p></div>
          <div className="flex items-center gap-2"><StatusBadge status={o.status} />{(o.status === "PENDING_PAYMENT" || o.status === "CANCELLED") && <PayAgainButton orderId={o.id} />}</div>
        </div>
        <OrderTimeline status={o.status} />
        {o.trackingNumber && <p className="rounded-xl bg-doshi-50 p-3 text-sm">🚚 Enviado con <b>{o.carrier || "transportadora"}</b> · Guía <b>{o.trackingNumber}</b></p>}
        <table className="w-full text-sm">
          <tbody className="divide-y divide-doshi-100">
            {o.items.map((i) => <tr key={i.id}><td className="py-2">{i.quantity} × {i.name}</td><td className="py-2 text-right font-bold">{formatCOP(i.price * i.quantity)}</td></tr>)}
            <tr><td className="py-2">Envío</td><td className="py-2 text-right">{o.shippingCost ? formatCOP(o.shippingCost) : "Gratis"}</td></tr>
            {o.discount > 0 && <tr><td className="py-2 text-emerald-700">Descuento{o.couponCode ? ` (${o.couponCode})` : ""}</td><td className="py-2 text-right text-emerald-700">−{formatCOP(o.discount)}</td></tr>}
            <tr><td className="py-2 text-lg font-bold">Total</td><td className="py-2 text-right text-lg font-black">{formatCOP(o.total)}</td></tr>
          </tbody>
        </table>
        <div className="text-sm text-gray-600"><b>Envío a:</b> {o.shipName} · {o.shipAddress}, {o.shipCity}, {o.shipDepartment}, {o.shipCountry} · {o.shipPhone}</div>
      </div>
    </div>
  );
}
