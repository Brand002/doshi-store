"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { trackEvent } from "./visit-tracker";
import { extrasUnitPrice, type Offered } from "@/lib/extras";

/** opts: firma/dedicatoria que ofrece el producto (precio por unidad, 0 = gratis). firma/dedicaOn/dedica: lo que marcó el cliente */
export type CartItem = { productId: string; slug: string; name: string; price: number; image: string | null; quantity: number; stock: number; size?: string | null;
  opts?: Offered; firma?: boolean; dedicaOn?: boolean; dedica?: string;
  /** true = "stock" es el de esta talla (el producto lleva cantidad por talla) */
  perSize?: boolean };

/** Precio de 1 unidad con la firma/dedicatoria marcadas */
export const unitPrice = (i: CartItem) => i.price + extrasUnitPrice(i.opts, { firma: i.firma, dedica: i.dedicaOn ? "x" : null });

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
  setExtras: (key: string, patch: Partial<Pick<CartItem, "firma" | "dedicaOn" | "dedica">>) => void;
  /** Actualiza las opciones vigentes de cada producto (el admin pudo cambiarlas después de agregarlo) */
  syncOpts: (map: Record<string, Offered | null>) => void;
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
    subtotal: items.reduce((a, i) => a + i.quantity * unitPrice(i), 0),
    add: (item, qty = 1) => {
      trackEvent(`/producto/${item.slug}`, "cart"); // estadística: agregó al carrito
      setItems((prev) => {
        const k = itemKey(item);
        const used = item.perSize ? prev.filter((p) => itemKey(p) === k).reduce((a, p) => a + p.quantity, 0) : unitsOf(prev, item.productId);
        const room = Math.max(0, item.stock - used);
        const n = Math.min(qty, room);
        if (n <= 0) return prev;
        if (prev.some((p) => itemKey(p) === k)) return prev.map((p) => (itemKey(p) === k ? { ...p, ...item, quantity: p.quantity + n } : p));
        return [...prev, { ...item, quantity: n }];
      });
    },
    setQty: (id, qty) =>
      setItems((prev) => prev.map((p) => {
        if (itemKey(p) !== id) return p;
        const others = p.perSize ? 0 : unitsOf(prev, p.productId) - p.quantity;
        return { ...p, quantity: Math.max(1, Math.min(qty, p.stock - others)) };
      })),
    remove: (id) => setItems((prev) => prev.filter((p) => itemKey(p) !== id)),
    clear: () => setItems([]),
    setExtras: (key, patch) => setItems((prev) => prev.map((p) => (itemKey(p) === key ? { ...p, ...patch } : p))),
    syncOpts: (map) => setItems((prev) => {
      let changed = false;
      const next = prev.map((p) => {
        if (!(p.productId in map)) return p;
        const o = map[p.productId] ?? undefined;
        if (JSON.stringify(o ?? null) === JSON.stringify(p.opts ?? null)) return p;
        changed = true;
        // Si una opción ya no se ofrece, se desmarca
        return { ...p, opts: o, firma: o?.firma !== undefined ? p.firma : false, dedicaOn: o?.dedica !== undefined ? p.dedicaOn : false };
      });
      return changed ? next : prev;
    }),
  }), [items, ready]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart debe usarse dentro de CartProvider");
  return c;
}
