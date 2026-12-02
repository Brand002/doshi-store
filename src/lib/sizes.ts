/** Tallas por defecto para la categoría Camisetas (si el producto no define las suyas) */
export const DEFAULT_SHIRT_SIZES = ["S", "M", "L", "XL", "XXL"];

export function parseSizes(raw: string | null | undefined) {
  return (raw ?? "").split(/[,;/]+/).map((s) => s.trim().toUpperCase()).filter(Boolean).filter((s, i, a) => a.indexOf(s) === i).slice(0, 12);
}

/** Tallas que el cliente debe escoger para este producto ([] = no lleva talla) */
export function sizesOf(p: { sizes?: string | null; category?: string | null; categorySlug?: string | null }) {
  const own = parseSizes(p.sizes);
  if (own.length) return own;
  return /camiset/i.test(`${p.category ?? ""} ${p.categorySlug ?? ""}`) ? DEFAULT_SHIRT_SIZES : [];
}
