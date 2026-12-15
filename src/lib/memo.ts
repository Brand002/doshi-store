/**
 * Caché en memoria para lo que leen TODAS las visitas de la tienda (categorías, productos, apariencia, ajustes).
 * Render corre una sola instancia, así que basta con la memoria del proceso: cada dato se pide a la base de datos
 * como máximo una vez cada TTL, en vez de en cada visita. Al guardar algo en el admin se limpia todo (invalidateMemo).
 */
import { dropBytes } from "./byte-cache";

type Entry = { t: number; v: Promise<unknown> };
const g = globalThis as unknown as { __doshiMemo?: Map<string, Entry> };
const store = (g.__doshiMemo ??= new Map());

export const MEMO_TTL = 60_000; // 1 minuto como máximo de datos viejos si algo cambia por otra vía

export function memo<T>(key: string, fn: () => Promise<T>, ttl = MEMO_TTL): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && now - hit.t < ttl) return hit.v as Promise<T>;
  const v = fn();
  store.set(key, { t: now, v });
  v.catch(() => { if (store.get(key)?.v === v) store.delete(key); }); // los errores no se guardan
  if (store.size > 500) for (const [k, e] of store) if (now - e.t >= ttl) store.delete(k); // limpieza
  return v;
}

/** Borra toda la caché (después de cualquier cambio en productos, categorías o ajustes) */
export function invalidateMemo() {
  store.clear();
  dropBytes("main:"); // fotos principales y de la marca pueden cambiar sin cambiar de dirección
  dropBytes("brand:");
}
