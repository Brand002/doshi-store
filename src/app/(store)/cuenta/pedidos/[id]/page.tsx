import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { requireUser } from "@/lib/auth";
import { formatCOP, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { PayAgainButton } from "@/components/pay-again-button";
import { transferActive } from "@/lib/transfer";
import { OrderTimeline } from "@/components/order-timeline";
import { invoicePath, isPaidOrder } from "@/lib/invoices";

export const dynamic = "force-dynamic";

export default async function MyOrderPage({ params }: { params: { id: string } }) {
  const user = await requireUser("/cuenta");
  const o = await db.query.orders.findFirst({ where: and(eq(orders.id, params.id), eq(orders.userId, user.id)), with: { items: true, invoice: { columns: { number: true } } } });
  if (!o) notFound();
  const transfer = await transferActive();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/cuenta" className="text-sm font-semibold text-doshi-700">← Mis pedidos</Link>
      <div className="card space-y-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-xl font-black">{o.reference}</h1><p className="text-sm text-gray-500">{formatDate(o.createdAt)}</p></div>
          <div className="flex items-center gap-2"><StatusBadge status={o.status} />{(o.status === "PENDING_PAYMENT" || o.status === "CANCELLED") && <PayAgainButton orderId={o.id} transfer={transfer} label={transfer ? "Pagar / enviar comprobante" : "Pagar ahora"} />}</div>
        </div>
        <OrderTimeline status={o.status} />
        {o.status === "PAYMENT_REVIEW" && <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">🧾 Recibimos tu comprobante y lo estamos verificando. Te avisamos por el chat apenas el pago quede aprobado. <Link href={`/transferencia/${o.id}`} className="font-bold underline">Ver detalle</Link></p>}
        {o.status === "PENDING_PAYMENT" && o.paymentStatus === "REJECTED" && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">No pudimos confirmar tu pago. Revisa el chat para ver el motivo y vuelve a enviar el comprobante.</p>}
        {o.trackingNumber && !o.ecSandbox && <p className="rounded-xl bg-doshi-50 p-3 text-sm">🚚 {o.status === "PREPARING" ? "Se enviará" : "Enviado"} con <b>{o.carrier || "transportadora"}</b> · Guía <b>{o.trackingNumber}</b>{o.ecStatus && <span className="block text-xs text-doshi-800">Estado del envío: <b>{o.ecStatus}</b></span>}</p>}
        <table className="w-full text-sm">
          <tbody className="divide-y divide-doshi-100">
            {o.items.map((i) => <tr key={i.id}><td className="py-2">{i.quantity} × {i.name}{i.dedicatoria && <span className="mt-0.5 block text-xs italic text-gray-500">💌 “{i.dedicatoria}”</span>}</td><td className="py-2 text-right font-bold">{formatCOP(i.price * i.quantity)}</td></tr>)}
            <tr><td className="py-2">Envío</td><td className="py-2 text-right">{o.shippingCost ? formatCOP(o.shippingCost) : "Gratis"}</td></tr>
            {o.discount > 0 && <tr><td className="py-2 text-emerald-700">Descuento{o.couponCode ? ` (${o.couponCode})` : ""}</td><td className="py-2 text-right text-emerald-700">−{formatCOP(o.discount)}</td></tr>}
            <tr><td className="py-2 text-lg font-bold">Total</td><td className="py-2 text-right text-lg font-black">{formatCOP(o.total)}</td></tr>
          </tbody>
        </table>
        {(o.invoice || isPaidOrder(o)) && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-doshi-100 bg-doshi-50 p-4">
            <span className="grid h-11 w-10 shrink-0 place-items-center rounded-lg bg-red-500 text-[11px] font-black text-white">PDF</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-doshi-950">Comprobante de compra</p>
              <p className="text-xs text-gray-500">{o.invoice ? `N.º ${o.invoice.number}` : "Listo para ver o descargar"}</p>
            </div>
            <a href={invoicePath(o.id)} target="_blank" rel="noopener" className="btn-primary px-4 py-2 text-sm">Ver</a>
            <a href={`${invoicePath(o.id)}?descargar=1`} className="btn-secondary px-4 py-2 text-sm">Descargar</a>
          </div>
        )}
        <div className="text-sm text-gray-600"><b>Envío a:</b> {o.shipName} · {o.shipAddress}, {o.shipCity}, {o.shipDepartment}, {o.shipCountry} · {o.shipPhone}</div>
      </div>
    </div>
  );
}
