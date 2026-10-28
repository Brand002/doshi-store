"use client";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSessionUser } from "./auth-context";
import { useCart } from "./cart-context";
import { CartIcon } from "./icons";
import type { CardProduct } from "./product-card";

export function AddToCartButton({ product, compact = false }: { product: CardProduct; compact?: boolean }) {
  const { add, items } = useCart();
  const user = useSessionUser();
  const router = useRouter();
  const pathname = usePathname();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const inCart = items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const left = product.stock - inCart;

  const onAdd = () => {
    // Para comprar hay que iniciar sesión primero
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}&motivo=compra`);
      return;
    }
    add({ productId: product.id, slug: product.slug, name: product.name, price: product.price, image: product.image, stock: product.stock }, compact ? 1 : qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  if (product.stock <= 0) return <button disabled className="btn-secondary mt-3 w-full">Sin stock</button>;

  return (
    <div className={`mt-3 flex gap-2 ${compact ? "" : "items-center"}`}>
      {!compact && (
        <div className="flex items-center rounded-xl border border-doshi-200 bg-white">
          <button type="button" className="px-3 py-2 text-lg font-bold" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
          <span className="w-8 text-center font-bold">{qty}</span>
          <button type="button" className="px-3 py-2 text-lg font-bold" onClick={() => setQty((q) => Math.min(left, q + 1))}>+</button>
        </div>
      )}
      <button type="button" onClick={onAdd} disabled={left <= 0} className="btn-primary flex-1">
        <CartIcon className="h-4 w-4" /> {added ? "¡Agregado!" : left <= 0 ? "Límite alcanzado" : "Agregar"}
      </button>
    </div>
  );
}
