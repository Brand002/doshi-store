"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatCOP } from "@/lib/utils";
import { PayAgainButton } from "@/components/pay-again-button";
import { ClearCart } from "../resultado/clear-cart";

type St = { status: string; paymentStatus: string | null; reference: string };
const PAID = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"];

export function WaitingPayment({ orderId, reference, total, initialStatus }: { orderId: string; reference: string; total: number; initialStatus: string }) {
  const [st, setSt] = useState<St>({ status: initialStatus, paymentStatus: null, reference });

  // Consulta el pedido cada pocos segundos (y al volver a esta pestaña) hasta que Wompi confirme
  useEffect(() => {
    let alive = true;
    const tick = () => fetch(`/api/orders/${orderId}`, { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((d) => { if (alive && d) setSt(d); }).catch(() => {});
    tick();
    const t = setInterval(tick, 4000);
    const onVis = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [orderId]);

  const paid = PAID.includes(st.status);
  const failed = st.status === "CANCELLED";
  const pending = st.paymentStatus === "PENDING";

  return (
    <div className="card mx-auto max-w-lg space-y-5 p-8 text-center">
      {paid ? (
        <>
          <ClearCart />
          <div className="text-6xl">🎉</div>
          <h1 className="text-2xl font-black text-emerald-600">¡Pago aprobado!</h1>
          <p className="text-gray-600">Recibimos tu pedido y ya lo estamos alistando. Puedes cerrar la pestaña de Wompi.</p>
        </>
      ) : failed ? (
        <>
          <div className="text-6xl">😿</div>
          <h1 className="text-2xl font-black text-red-600">El pago no fue aprobado</h1>
          <p className="text-gray-600">No se realizó ningún cobro. Puedes intentarlo de nuevo con otro medio de pago.</p>
        </>
      ) : (
        <>
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-doshi-200 border-t-doshi-600" />
          <h1 className="text-2xl font-black text-doshi-950">Completa el pago en la otra pestaña</h1>
          <p className="text-gray-600">
            {pending
              ? "Tu pago está en proceso (PSE o efectivo en corresponsal). Te avisaremos aquí y en Mi cuenta apenas se confirme."
              : "Abrimos la pantalla segura de Wompi en una pestaña nueva. Cuando pagues, esta página se actualiza sola."}
          </p>
        </>
      )}

      <div className="rounded-xl bg-doshi-50 p-4 text-left text-sm">
        <p><b>Pedido:</b> {st.reference}</p>
        <p><b>Total:</b> {formatCOP(total)}</p>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {!paid && !pending && <PayAgainButton orderId={orderId} label={failed ? "Intentar de nuevo" : "Abrir otra vez el pago"} stay />}
        <Link href={`/cuenta/pedidos/${orderId}`} className="btn-secondary">Ver mi pedido</Link>
        <Link href="/" className="btn-ghost">Seguir comprando</Link>
      </div>
      {!paid && !failed && <p className="text-xs text-gray-400">¿No se abrió la pestaña? Revisa que tu navegador no haya bloqueado las ventanas emergentes y toca “Abrir otra vez el pago”.</p>}
    </div>
  );
}
