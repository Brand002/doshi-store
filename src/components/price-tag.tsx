import { formatCOP } from "@/lib/utils";

/** % de descuento si hay "precio antes" mayor que el precio actual (si no, null) */
export function discountPct(price: number, compareAt?: number | null) {
  return compareAt && compareAt > price && price >= 0 ? Math.round((1 - price / compareAt) * 100) : null;
}

/** Precio con promoción: el de antes tachado, el de ahora y el % de descuento */
export function PriceTag({ price, compareAt, size = "md" }: { price: number; compareAt?: number | null; size?: "md" | "lg" }) {
  const pct = discountPct(price, compareAt);
  const big = size === "lg";
  if (!pct) return <span className={big ? "text-3xl font-black text-doshi-700" : "text-lg font-black text-doshi-900"}>{formatCOP(price)}</span>;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={big ? "text-3xl font-black text-pink-600" : "text-lg font-black text-pink-600"}>{formatCOP(price)}</span>
      <s className={`${big ? "text-lg" : "text-sm"} font-semibold text-gray-400`} aria-label={`Antes ${formatCOP(compareAt!)}`}>{formatCOP(compareAt!)}</s>
      <span className={`rounded-full bg-pink-500 px-2 py-0.5 ${big ? "text-sm" : "text-[11px]"} font-black text-white`}>-{pct}%</span>
    </span>
  );
}
