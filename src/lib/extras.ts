/** Personalización por producto: firma y dedicatoria (con recargo opcional) + peso por talla. Se usa en cliente y servidor. */
export type ExtraOpt = { on: boolean; price: number | null }; // price vacío o 0 = gratis
export type ProductExtras = { firma?: ExtraOpt; dedica?: ExtraOpt };
export type SizeWeights = Record<string, number>; // gramos por talla (ej. { S: 180, XL: 260 })
export type ExtrasSel = { firma?: boolean; dedica?: string | null };

export const DEDICA_MAX = 200;

/** Opciones visibles para el cliente: precio por unidad (0 = gratis) o undefined si no se ofrece */
export function offered(x: ProductExtras | null | undefined) {
  return {
    firma: x?.firma?.on ? Math.max(0, x.firma.price ?? 0) : undefined,
    dedica: x?.dedica?.on ? Math.max(0, x.dedica.price ?? 0) : undefined,
  };
}
export type Offered = ReturnType<typeof offered>;

/** Recargo por unidad según lo que marcó el cliente (solo cuenta lo que el producto ofrece) */
export function extrasUnitPrice(o: Offered | null | undefined, sel: ExtrasSel) {
  if (!o) return 0;
  return (sel.firma && o.firma !== undefined ? o.firma : 0) + (sel.dedica && o.dedica !== undefined ? o.dedica : 0);
}

/** Texto corto para el nombre de la línea del pedido (sale en recibos, correos, admin y guía) */
export function extrasLabel(sel: ExtrasSel) {
  return `${sel.firma ? " · Con firma" : ""}${sel.dedica ? " · Con dedicatoria" : ""}`;
}

export const cleanDedica = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, DEDICA_MAX);

/** Peso de 1 unidad: el de su talla si lo tiene, si no el peso general del producto */
export function unitWeight(base: number | null | undefined, sw: SizeWeights | null | undefined, size: string | null | undefined) {
  const s = size ? sw?.[size.toUpperCase()] : undefined;
  return s && s > 0 ? s : base ?? null;
}
