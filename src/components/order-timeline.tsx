const steps = [["PAID", "Pagado"], ["PREPARING", "Alistando"], ["SHIPPED", "Enviado"], ["DELIVERED", "Entregado"]] as const;
export function OrderTimeline({ status }: { status: string }) {
  if (status === "CANCELLED" || status === "PENDING_PAYMENT" || status === "PAYMENT_REVIEW") return null;
  const idx = steps.findIndex(([s]) => s === status);
  return (
    <ol className="flex items-center gap-2">
      {steps.map(([s, l], i) => (
        <li key={s} className="flex flex-1 flex-col items-center gap-1 text-center text-xs font-bold">
          <span className={`h-2 w-full rounded-full ${i <= idx ? "bg-doshi-600" : "bg-doshi-100"}`} />
          <span className={i <= idx ? "text-doshi-800" : "text-gray-400"}>{l}</span>
        </li>
      ))}
    </ol>
  );
}
