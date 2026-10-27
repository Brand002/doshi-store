"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = { productId: string; slug: string; name: string; price: number; image: string | null; quantity: number; stock: number };

type Ctx = {
  items: CartItem[];
  count: number;
  subtotal: number;
  ready: boolean;
  add: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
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
        const found = prev.find((p) => p.productId === item.productId);
        if (found) return prev.map((p) => p.productId === item.productId ? { ...p, ...item, quantity: Math.min(p.quantity + qty, item.stock) } : p);
        return [...prev, { ...item, quantity: Math.min(qty, item.stock) }];
      }),
    setQty: (id, qty) =>
      setItems((prev) => prev.map((p) => (p.productId === id ? { ...p, quantity: Math.max(1, Math.min(qty, p.stock)) } : p))),
    remove: (id) => setItems((prev) => prev.filter((p) => p.productId !== id)),
    clear: () => setItems([]),
  }), [items, ready]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart debe usarse dentro de CartProvider");
  return c;
}
