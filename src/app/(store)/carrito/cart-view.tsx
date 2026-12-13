"use client";
import Link from "next/link";
import { useEffect } from "react";
import { itemKey, unitPrice, useCart, type CartItem } from "@/components/cart-context";
import { DEDICA_MAX } from "@/lib/extras";
import { ProductImage } from "@/components/product-image";
import { TrashIcon } from "@/components/icons";
import { BrandImage } from "@/components/logo";
import { formatCOP } from "@/lib/utils";

export function CartView({ shippingCost, freeFrom, byCity = false }: { shippingCost: number; freeFrom: number; byCity?: boolean }) {
  const { items, subtotal, setQty, remove, ready, setExtras, syncOpts } = useCart();
  // Opciones vigentes (firma/dedicatoria) de los productos del carrito
  const idsKey = [...new Set(items.map((i) => i.productId))].sort().join(",");
  useEffect(() => {
    if (!ready || !idsKey) return;
    fetch(`/api/cart/opts?ids=${encodeURIComponent(idsKey)}`).then((r) => (r.ok ? r.json() : null)).then((m) => m && syncOpts(m)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, idsKey]);
  if (!ready) return null;
  const missingDedica = items.some((i) => i.dedicaOn && i.opts?.dedica !== undefined && !(i.dedica ?? "").trim());
  const shipping = subtotal === 0 ? 0 : freeFrom > 0 && subtotal >= freeFrom ? 0 : shippingCost;

  if (items.length === 0)
    return (
      <div className="card mx-auto flex max-w-md flex-col items-center gap-3 p-12 text-center">
        <BrandImage place="pages" />
        <h1 className="text-xl font-black">Tu carrito está vacío</h1>
        <Link href="/" className="btn-primary">Ir a la tienda</Link>
      </div>
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="card divide-y divide-doshi-100">
        <h1 className="p-5 text-2xl font-black text-doshi-950">Tu carrito</h1>
        {items.map((i) => (
          <div key={itemKey(i)} className="flex gap-4 p-5">
            <Link href={`/producto/${i.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl"><ProductImage src={i.image} alt={i.name} /></Link>
            <div className="flex flex-1 flex-col">
              <Link href={`/producto/${i.slug}`} className="font-bold hover:text-doshi-700">{i.name}</Link>
              {i.size && <span className="mt-0.5 w-fit rounded-md bg-doshi-100 px-2 py-0.5 text-xs font-bold text-doshi-800">Talla {i.size}</span>}
              <span className="text-sm text-gray-500">{formatCOP(unitPrice(i))} c/u</span>
              <Extras i={i} onChange={(patch) => setExtras(itemKey(i), patch)} />
              <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                <div className="flex items-center rounded-xl border border-doshi-200">
                  <button className="px-3 py-1.5 font-bold" onClick={() => setQty(itemKey(i), i.quantity - 1)}>−</button>
                  <span className="w-8 text-center font-bold">{i.quantity}</span>
                  <button className="px-3 py-1.5 font-bold" onClick={() => setQty(itemKey(i), i.quantity + 1)}>+</button>
                </div>
                <span className="font-black">{formatCOP(unitPrice(i) * i.quantity)}</span>
                <button onClick={() => remove(itemKey(i))} className="btn-ghost px-2 text-red-600" aria-label="Quitar"><TrashIcon className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        ))}
      </section>
      <aside className="card h-fit space-y-3 p-5 lg:sticky lg:top-24">
        <h2 className="text-lg font-black">Resumen</h2>
        <div className="flex justify-between text-sm"><span>Subtotal</span><span className="font-bold">{formatCOP(subtotal)}</span></div>
        <div className="flex justify-between text-sm"><span>Envío</span><span className="font-bold">{shipping === 0 ? "Gratis" : byCity ? <span className="text-xs font-semibold text-gray-500">Según tu ciudad</span> : formatCOP(shipping)}</span></div>
        {freeFrom > 0 && subtotal < freeFrom && <p className="rounded-lg bg-doshi-50 p-2 text-xs text-doshi-800">Te faltan {formatCOP(freeFrom - subtotal)} para envío gratis 🚚</p>}
        <div className="flex justify-between border-t border-doshi-100 pt-3 text-lg"><span className="font-bold">Total</span><span className="font-black text-doshi-800">{formatCOP(subtotal + (byCity ? 0 : shipping))}{byCity && shipping > 0 && <span className="block text-right text-xs font-semibold text-gray-500">+ envío</span>}</span></div>
        {missingDedica && <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-800">✍️ Escribe el texto de la dedicatoria (o desmárcala) para continuar.</p>}
        {missingDedica
          ? <button type="button" disabled className="btn-primary w-full py-3 opacity-50">Continuar con el pago</button>
          : <Link href="/checkout" className="btn-primary w-full py-3">Continuar con el pago</Link>}
        <Link href="/" className="btn-ghost w-full">Seguir comprando</Link>
      </aside>
    </div>
  );
}

const fee = (n: number | undefined) => (n ? `+${formatCOP(n)} c/u` : "Gratis");

/** Firma y dedicatoria: solo aparecen si el producto las ofrece */
function Extras({ i, onChange }: { i: CartItem; onChange: (p: Partial<Pick<CartItem, "firma" | "dedicaOn" | "dedica">>) => void }) {
  const o = i.opts;
  if (!o || (o.firma === undefined && o.dedica === undefined)) return null;
  return (
    <div className="mt-2 space-y-2 rounded-xl border border-doshi-100 bg-doshi-50/50 p-3">
      <p className="text-xs font-black uppercase tracking-wide text-doshi-700">Personalízalo</p>
      {o.firma !== undefined && (
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" checked={!!i.firma} onChange={(e) => onChange({ firma: e.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 accent-doshi-600" />
          <span><span className="font-semibold">✍️ Firmado</span> <span className="whitespace-nowrap text-xs text-gray-500">({fee(o.firma)})</span></span>
        </label>
      )}
      {o.dedica !== undefined && (
        <div>
          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <input type="checkbox" checked={!!i.dedicaOn} onChange={(e) => onChange({ dedicaOn: e.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 accent-doshi-600" />
            <span><span className="whitespace-nowrap font-semibold">💌 Con dedicatoria</span> <span className="whitespace-nowrap text-xs text-gray-500">({fee(o.dedica)})</span></span>
          </label>
          {i.dedicaOn && (
            <div className="mt-2">
              <textarea value={i.dedica ?? ""} onChange={(e) => onChange({ dedica: e.target.value.slice(0, DEDICA_MAX) })} rows={2} maxLength={DEDICA_MAX}
                placeholder="Ej: Para Sofi, con mucho cariño 💜" className={`input text-sm ${(i.dedica ?? "").trim() ? "" : "border-amber-300"}`} />
              <p className="mt-0.5 text-right text-[11px] text-gray-400">{(i.dedica ?? "").length}/{DEDICA_MAX}{i.quantity > 1 ? " · la misma dedicatoria para todas las unidades" : ""}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
