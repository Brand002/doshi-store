"use client";
import { useState } from "react";
export function PayAgainButton({ orderId }: { orderId: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        disabled={loading}
        className="btn-primary px-3 py-1.5 text-xs"
        onClick={async () => {
          setLoading(true);
          const res = await fetch(`/api/orders/${orderId}/pay`, { method: "POST" });
          const data = await res.json();
          if (res.ok) window.location.href = data.checkoutUrl;
          else { setError(data.error); setLoading(false); }
        }}
      >{loading ? "Abriendo el pago…" : "Pagar ahora"}</button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
