"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSessionUser } from "./auth-context";
import { itemKey, unitsOf, useCart } from "./cart-context";
import { LOW_STOCK } from "@/lib/utils";
import { CartIcon } from "./icons";
import type { CardProduct } from "./product-card";
import { sizesOf } from "@/lib/sizes";
import { offered } from "@/lib/extras";

export function AddToCartButton({ product, compact = false }: { product: CardProduct; compact?: boolean }) {
  const { add, items } = useCart();
  const user = useSessionUser();
  const router = useRouter();
  const pathname = usePathname();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const sizes = sizesOf(product);
  const [size, setSize] = useState<string | null>(null);
  const [needSize, setNeedSize] = useState(false);
  // Cantidad por talla (si el producto la lleva): cada talla tiene su propio límite
  const ss = sizes.length && product.sizeStock && Object.keys(product.sizeStock).length ? product.sizeStock : null;
  const sizeLeft = (s: string) => (ss?.[s] ?? 0) - items.filter((i) => itemKey(i) === itemKey({ productId: product.id, size: s })).reduce((a, i) => a + i.quantity, 0);
  const left = ss ? (size ? sizeLeft(size) : Math.max(0, ...sizes.map(sizeLeft))) : product.stock - unitsOf(items, product.id);

  const onAdd = () => {
    // Para comprar hay que iniciar sesión primero
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}&motivo=compra`);
      return;
    }
    if (sizes.length && !size) { setNeedSize(true); return; }
    add({ productId: product.id, slug: product.slug, name: product.name, price: product.price, image: product.image,
      stock: ss && size ? ss[size] ?? 0 : product.stock, perSize: !!ss, size: sizes.length ? size : null, opts: offered(product.extras) }, compact ? 1 : Math.min(qty, left));
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  if (product.stock <= 0) return <button disabled className="btn-secondary mt-3 w-full">Sin stock</button>;

  // En las tarjetas, los productos con talla llevan a la página del producto para escogerla
  if (compact && sizes.length) return <Link href={`/producto/${product.slug}`} className="btn-secondary mt-3 w-full">Elegir talla</Link>;

  return (
    <div className="mt-3 space-y-4">
      {!compact && sizes.length > 0 && (
        <div>
          <p className="text-sm text-gray-700">Talla: <b className="text-doshi-950">{size ?? "elige una"}</b></p>
          <div role="radiogroup" aria-label="Talla" className="mt-2 flex flex-wrap gap-2">
            {sizes.map((s) => {
              const out = ss ? (ss[s] ?? 0) <= 0 : false;
              return (
                <button key={s} type="button" role="radio" aria-checked={size === s} disabled={out} title={out ? "Agotada" : undefined}
                  onClick={() => { setSize(s); setNeedSize(false); setQty(1); }}
                  className={`relative min-w-12 rounded-xl border-2 px-3 py-2 text-sm font-bold transition ${out ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-300 line-through" : size === s ? "border-doshi-600 bg-doshi-50 text-doshi-800" : "border-dashed border-doshi-200 bg-white text-gray-700 hover:border-doshi-400"}`}>
                  {s}
                </button>
              );
            })}
          </div>
          {ss && size && (ss[size] ?? 0) > 0 && (ss[size] ?? 0) <= LOW_STOCK && (
            <p className="mt-2 w-fit rounded-full bg-red-600 px-2.5 py-1 text-xs font-black text-white">🔥 {ss[size] === 1 ? `¡Queda 1 en talla ${size}!` : `¡Quedan ${ss[size]} en talla ${size}!`}</p>
          )}
          {ss && sizes.some((s) => (ss[s] ?? 0) <= 0) && <p className="mt-1 text-xs text-gray-500">Las tallas tachadas están agotadas.</p>}
          {needSize && <p className="mt-2 text-sm font-semibold text-red-600">Elige una talla para agregarla al carrito.</p>}
        </div>
      )}
      <div className={`flex gap-2 ${compact ? "" : "items-center"}`}>
        {!compact && (
          <div className="flex items-center rounded-xl border border-doshi-200 bg-white">
            <button type="button" className="px-3 py-2 text-lg font-bold" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
            <span className="w-8 text-center font-bold">{qty}</span>
            <button type="button" className="px-3 py-2 text-lg font-bold" onClick={() => setQty((q) => Math.min(Math.max(1, left), q + 1))}>+</button>
          </div>
        )}
        <button type="button" onClick={onAdd} disabled={left <= 0} className="btn-primary flex-1">
          <CartIcon className="h-4 w-4" /> {added ? "¡Agregado!" : left <= 0 ? "Límite alcanzado" : "Agregar"}
        </button>
      </div>
    </div>
  );
}
