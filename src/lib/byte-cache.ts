/**
 * Caché en memoria de imágenes (bytes) para no leerlas de la base de datos en cada visita.
 * Límite de tamaño total: cuando se llena, se descartan las menos usadas.
 */
type E = { data: Uint8Array; mime: string };
const MAX_BYTES = 64 * 1024 * 1024; // 64 MB (el servidor tiene 512 MB)
const g = globalThis as unknown as { __doshiBytes?: { map: Map<string, E>; size: number } };
const c = (g.__doshiBytes ??= { map: new Map(), size: 0 });

export async function cachedBytes(key: string, load: () => Promise<E | null>): Promise<E | null> {
  const hit = c.map.get(key);
  if (hit) { c.map.delete(key); c.map.set(key, hit); return hit; } // lo vuelve "reciente"
  const v = await load();
  if (!v || v.data.byteLength > 8 * 1024 * 1024) return v; // archivos muy grandes no se guardan
  c.map.set(key, v); c.size += v.data.byteLength;
  for (const [k, e] of c.map) { if (c.size <= MAX_BYTES) break; c.map.delete(k); c.size -= e.data.byteLength; }
  return v;
}

/** Borra las imágenes que pueden cambiar sin cambiar de URL (las que empiezan con el prefijo) */
export function dropBytes(prefix: string) {
  for (const [k, e] of c.map) if (k.startsWith(prefix)) { c.map.delete(k); c.size -= e.data.byteLength; }
}
