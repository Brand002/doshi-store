"use client";
import { Spinner } from "@/components/forms/submit-button";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { openPaymentTab, sendToPayment } from "@/lib/payment-tab";
export function PayAgainButton({ orderId, label = "Pagar ahora", stay = false, transfer = false, wompi = false }: { orderId: string; label?: string; stay?: boolean; transfer?: boolean; wompi?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        disabled={loading}
        className="btn-primary px-3 py-1.5 text-xs"
        onClick={async () => {
          setLoading(true);
          // Transferencia (QR / llave): la página de pago se abre aquí mismo; Wompi en una pestaña nueva
          const tab = transfer && !wompi ? null : openPaymentTab();
          const res = await fetch(`/api/orders/${orderId}/pay${wompi ? "?metodo=wompi" : ""}`, { method: "POST" });
          const data = await res.json();
          if (res.ok && data.transfer) { tab?.close(); router.push(data.checkoutUrl); return; }
          if (res.ok) {
            const other = sendToPayment(tab, data.checkoutUrl);
            setLoading(false);
            if (other && !stay) router.push(`/pedido/esperando?id=${orderId}`);
          } else { tab?.close(); setError(data.error); setLoading(false); }
        }}
      >{loading ? <><Spinner />Abriendo el pago…</> : label}</button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
