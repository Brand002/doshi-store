"use client";
import Link from "next/link";
import { itemKey, useCart } from "@/components/cart-context";
import { ProductImage } from "@/components/product-image";
import { TrashIcon } from "@/components/icons";
import { DoshiMark } from "@/components/logo";
import { formatCOP } from "@/lib/utils";

export function CartView({ shippingCost, freeFrom, byCity = false }: { shippingCost: number; freeFrom: number; byCity?: boolean }) {
  const { items, subtotal, setQty, remove, ready } = useCart();
  if (!ready) return null;
  const shipping = subtotal === 0 ? 0 : freeFrom > 0 && subtotal >= freeFrom ? 0 : shippingCost;

  if (items.length === 0)
    return (
      <div className="card mx-auto flex max-w-md flex-col items-center gap-3 p-12 text-center">
        <DoshiMark className="h-24 w-24" />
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
              <span className="text-sm text-gray-500">{formatCOP(i.price)} c/u</span>
              <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                <div className="flex items-center rounded-xl border border-doshi-200">
                  <button className="px-3 py-1.5 font-bold" onClick={() => setQty(itemKey(i), i.quantity - 1)}>−</button>
                  <span className="w-8 text-center font-bold">{i.quantity}</span>
                  <button className="px-3 py-1.5 font-bold" onClick={() => setQty(itemKey(i), i.quantity + 1)}>+</button>
                </div>
                <span className="font-black">{formatCOP(i.price * i.quantity)}</span>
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
        <Link href="/checkout" className="btn-primary w-full py-3">Continuar con el pago</Link>
        <Link href="/" className="btn-ghost w-full">Seguir comprando</Link>
      </aside>
    </div>
  );
}
