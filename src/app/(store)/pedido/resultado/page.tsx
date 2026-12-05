import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { orderReferenceOf } from "@/lib/orders";
import { invoicePath, isPaidOrder } from "@/lib/invoices";
import { applyTransaction, fetchTransaction, isDemoPayments, type WompiTransaction } from "@/lib/wompi";
import { getSession } from "@/lib/auth";
import { formatCOP, STATUS_LABEL } from "@/lib/utils";
import { ClearCart } from "./clear-cart";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resultado del pago" };

// Wompi redirige aquí con ?id=<id_transacción>
export default async function ResultPage({ searchParams }: { searchParams: { id?: string; demo?: string } }) {
  const session = await getSession();
  let tx: WompiTransaction | null = searchParams.id ? await fetchTransaction(searchParams.id) : null;
  // Modo demo: el resultado viene de la pasarela simulada
  if (!tx && searchParams.demo && isDemoPayments()) {
    const d = await db.query.orders.findFirst({ where: eq(orders.reference, searchParams.demo) });
    if (d?.paymentStatus) tx = { id: d.wompiTransactionId ?? "DEMO", reference: d.reference, status: d.paymentStatus as WompiTransaction["status"], amount_in_cents: d.total * 100, currency: "COP", payment_method_type: d.paymentMethod ?? undefined };
  }
  if (tx && !searchParams.demo) await applyTransaction(tx);
  const order = tx ? await db.query.orders.findFirst({ where: eq(orders.reference, orderReferenceOf(tx.reference)) }) : null;
  const mine = order && session && order.userId === session.sub;

  const view =
    tx?.status === "APPROVED" ? { emoji: "🎉", title: "¡Pago aprobado!", text: "Recibimos tu pedido y ya lo estamos alistando.", color: "text-emerald-600" }
    : tx?.status === "PENDING" ? { emoji: "⏳", title: "Pago en proceso", text: "Tu banco aún está confirmando el pago (común en PSE). Te avisaremos cuando se apruebe.", color: "text-amber-600" }
    : tx ? { emoji: "😿", title: "El pago no fue aprobado", text: "No se realizó ningún cobro. Puedes intentarlo de nuevo desde tu cuenta.", color: "text-red-600" }
    : { emoji: "🤔", title: "No encontramos la transacción", text: "Si realizaste un pago, revisa el estado en tu cuenta en unos minutos.", color: "text-gray-700" };

  return (
    <div className="card mx-auto max-w-lg space-y-4 p-10 text-center">
      {tx?.status === "APPROVED" && <ClearCart />}
      <div className="text-6xl">{view.emoji}</div>
      <h1 className={`text-2xl font-black ${view.color}`}>{view.title}</h1>
      <p className="text-gray-600">{view.text}</p>
      {order && (
        <div className="rounded-xl bg-doshi-50 p-4 text-left text-sm">
          <p><b>Referencia:</b> {order.reference}</p>
          <p><b>Total:</b> {formatCOP(order.total)}</p>
          <p><b>Estado:</b> {STATUS_LABEL[order.status]}</p>
          {tx?.payment_method_type && <p><b>Medio de pago:</b> {tx.payment_method_type}</p>}
        </div>
      )}
      <div className="flex justify-center gap-2">
        {mine && <Link href={`/cuenta/pedidos/${order!.id}`} className="btn-primary">Ver mi pedido</Link>}
        {mine && isPaidOrder(order!) && <a href={invoicePath(order!.id)} target="_blank" rel="noopener" className="btn-secondary">📄 Comprobante</a>}
        <Link href="/" className="btn-secondary">Volver a la tienda</Link>
      </div>
    </div>
  );
}
