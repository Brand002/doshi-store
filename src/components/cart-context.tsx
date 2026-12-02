"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = { productId: string; slug: string; name: string; price: number; image: string | null; quantity: number; stock: number; size?: string | null };

/** Cada talla es una línea distinta del carrito */
export const itemKey = (i: { productId: string; size?: string | null }) => (i.size ? `${i.productId}::${i.size}` : i.productId);
/** Unidades de un producto en el carrito sumando todas sus tallas (el stock es por producto) */
export const unitsOf = (items: CartItem[], productId: string) => items.filter((i) => i.productId === productId).reduce((a, i) => a + i.quantity, 0);

type Ctx = {
  items: CartItem[];
  count: number;
  subtotal: number;
  ready: boolean;
  add: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const CartContext = createContext<Ctx | null>(null);
const KEY = "doshi_cart_v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch {}
  }, [items, ready]);

  const value = useMemo<Ctx>(() => ({
    items,
    ready,
    count: items.reduce((a, i) => a + i.quantity, 0),
    subtotal: items.reduce((a, i) => a + i.quantity * i.price, 0),
    add: (item, qty = 1) =>
      setItems((prev) => {
        const k = itemKey(item);
        const room = Math.max(0, item.stock - unitsOf(prev, item.productId));
        const n = Math.min(qty, room);
        if (n <= 0) return prev;
        if (prev.some((p) => itemKey(p) === k)) return prev.map((p) => (itemKey(p) === k ? { ...p, ...item, quantity: p.quantity + n } : p));
        return [...prev, { ...item, quantity: n }];
      }),
    setQty: (id, qty) =>
      setItems((prev) => prev.map((p) => {
        if (itemKey(p) !== id) return p;
        const others = unitsOf(prev, p.productId) - p.quantity;
        return { ...p, quantity: Math.max(1, Math.min(qty, p.stock - others)) };
      })),
    remove: (id) => setItems((prev) => prev.filter((p) => itemKey(p) !== id)),
    clear: () => setItems([]),
  }), [items, ready]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart debe usarse dentro de CartProvider");
  return c;
}
