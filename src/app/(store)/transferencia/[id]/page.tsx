import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, orders, paymentProofs } from "@/db";
import { requireUser } from "@/lib/auth";
import { getTransferSettings } from "@/lib/transfer";
import { formatCOP } from "@/lib/utils";
import { CopyButton, ProofUpload } from "./proof-upload";
import { PayAgainButton } from "@/components/pay-again-button";
import { ClearCart } from "../../pedido/resultado/clear-cart";

export const dynamic = "force-dynamic";
export const metadata = { title: "Paga tu pedido" };

export default async function TransferPage({ params }: { params: { id: string } }) {
  const user = await requireUser("/cuenta");
  const o = await db.query.orders.findFirst({ where: and(eq(orders.id, params.id), eq(orders.userId, user.id)) });
  if (!o) notFound();
  if (!["PENDING_PAYMENT", "PAYMENT_REVIEW", "CANCELLED"].includes(o.status)) redirect(`/cuenta/pedidos/${o.id}`);
  const s = await getTransferSettings();
  const proofs = await db.select({ id: paymentProofs.id, status: paymentProofs.status, createdAt: paymentProofs.createdAt, mime: paymentProofs.mime })
    .from(paymentProofs).where(eq(paymentProofs.orderId, o.id)).orderBy(desc(paymentProofs.createdAt)).limit(5);
  const review = o.status === "PAYMENT_REVIEW";

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {/* El carrito se vacía solo justo después de crear el pedido (no en visitas posteriores) */}
      {Date.now() - o.createdAt.getTime() < 15 * 60_000 && <ClearCart />}
      <div className="card space-y-5 p-6 text-center sm:p-8">
        <div>
          <p className="text-sm text-gray-500">Pedido <b className="text-gray-700">{o.reference}</b></p>
          <h1 className="text-2xl font-black text-doshi-950">{review ? "Estamos verificando tu pago 🧾" : "Paga tu pedido con transferencia"}</h1>
        </div>
        <div className="rounded-2xl bg-doshi-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-doshi-700">Total a transferir</p>
          <p className="text-4xl font-black text-doshi-900">{formatCOP(o.total)}</p>
          <p className="mt-1 text-xs text-gray-500">Transfiere el valor exacto para que podamos identificar tu pago.</p>
        </div>

        {review ? (
          <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Recibimos tu comprobante. Un asesor lo está revisando y te avisaremos por el chat (y en <Link href={`/cuenta/pedidos/${o.id}`} className="font-bold underline">tu pedido</Link>) apenas el pago quede aprobado. Si te equivocaste de archivo, puedes enviar otro abajo.</p>
        ) : o.paymentStatus === "REJECTED" ? (
          <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">No pudimos confirmar tu pago anterior. Revisa el motivo en el chat y vuelve a enviar el comprobante.</p>
        ) : null}

        {!review && (
          <>
            {s.hasQr && (
              <div className="space-y-2">
                <p className="text-sm font-bold">1. Escanea este QR desde la app de tu banco o billetera</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/api/transfer-qr" alt="Código QR para pagar" className="mx-auto aspect-square w-60 rounded-2xl border border-doshi-100 bg-white object-contain p-2" />
                <p className="text-xs text-gray-500">¿Estás en el celular? Haz captura de pantalla y ábrela desde la opción “Pagar con QR” de tu app.</p>
              </div>
            )}
            {s.key && (
              <div className="space-y-2">
                <p className="text-sm font-bold">{s.hasQr ? "o transfiere a" : "1. Transfiere a"} · {s.keyLabel}</p>
                <div className="flex items-center justify-center gap-2">
                  <code className="rounded-xl bg-gray-100 px-4 py-2 text-lg font-black text-gray-900">{s.key}</code>
                  <CopyButton text={s.key} />
                </div>
              </div>
            )}
            {(s.holder || s.bank) && <p className="text-sm text-gray-600">A nombre de <b>{s.holder || "Doshi Store"}</b>{s.bank && <> · {s.bank}</>}</p>}
            <p className="text-sm text-gray-600">En la descripción escribe: <b className="font-mono">{o.reference}</b></p>
            {s.instructions && <p className="whitespace-pre-line rounded-xl bg-gray-50 p-3 text-left text-sm text-gray-700">{s.instructions}</p>}
          </>
        )}

        <div className="space-y-2 border-t border-doshi-100 pt-4">
          <p className="text-sm font-bold">{review ? "¿Enviar otro comprobante?" : "2. Envíanos la foto o captura del comprobante"}</p>
          <ProofUpload orderId={o.id} />
          <p className="text-xs text-gray-500">También puedes enviarlo por el chat de la tienda con el botón 📎.</p>
        </div>
      </div>

      {proofs.length > 0 && (
        <div className="card p-4 text-sm">
          <p className="mb-2 font-bold">Comprobantes enviados</p>
          <ul className="space-y-1">
            {proofs.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2">
                <a href={`/api/payment-proofs/${p.id}`} target="_blank" rel="noopener" className="text-doshi-700 underline">{p.mime === "application/pdf" ? "📄 PDF" : "🖼️ Imagen"} · {new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" }).format(p.createdAt)}</a>
                <span className={`badge ${p.status === "approved" ? "bg-emerald-100 text-emerald-800" : p.status === "rejected" ? "bg-red-100 text-red-700" : "bg-sky-100 text-sky-800"}`}>{p.status === "approved" ? "Aprobado" : p.status === "rejected" ? "Rechazado" : "En revisión"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {s.mode === "both" && !review && (
        <div className="text-center text-sm text-gray-500">¿Prefieres pagar con tarjeta o PSE? <PayAgainButton orderId={o.id} wompi label="Pagar con Wompi" /></div>
      )}
      <p className="text-center text-sm"><Link href={`/cuenta/pedidos/${o.id}`} className="font-semibold text-doshi-700">← Ver mi pedido</Link></p>
    </div>
  );
}
