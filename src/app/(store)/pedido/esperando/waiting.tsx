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
          <div className="pulse-ring mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-doshi-50">
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="#7228e0" strokeWidth="2" strokeLinecap="round"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></svg>
          </div>
          <PaySteps step={pending ? 2 : 1} />
          <h1 className="text-2xl font-black text-doshi-950">{pending ? "Confirmando con el banco…" : "Completa el pago en la otra pestaña"}</h1>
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

/** Pasos del pago: pedido creado → pagando en Wompi → confirmando con el banco */
function PaySteps({ step }: { step: 1 | 2 }) {
  const labels = ["Pedido creado", "Pago en Wompi", "Confirmación"];
  return (
    <div className="mx-auto max-w-xs" aria-label={`Paso ${step + 1} de 3: ${labels[step]}`}>
      <div className="flex gap-1.5">
        {labels.map((l, k) => (
          <div key={l} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-doshi-100">
            {k < step && <div className="step-fill absolute inset-0 bg-doshi-600" />}
            {k === step && <div className="step-active absolute inset-y-0 left-0 w-1/2 rounded-full bg-doshi-500" />}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] font-semibold">
        {labels.map((l, k) => <span key={l} className={k <= step ? "text-doshi-700" : "text-gray-400"}>{k < step ? "✓ " : ""}{l}</span>)}
      </div>
    </div>
  );
}
