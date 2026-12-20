import "server-only";
import { memo } from "./memo";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db, categories, products, productImages } from "@/db";
import { productImage , LOW_STOCK } from "./utils";

/** { nombre de categoría: ícono elegido } para dibujar el mismo ícono en toda la tienda */
export async function getCategoryIconMap(): Promise<Record<string, string>> {
  return memo("catIcons", async () => {
  try {
    const rows = await db.select({ name: categories.name, icon: categories.icon }).from(categories);
    return Object.fromEntries(rows.filter((r) => r.icon).map((r) => [r.name, r.icon as string]));
  } catch { return {}; }
  });
}

export async function getCategoriesWithCount(onlyActive = true) {
  // La tienda (solo activos) se lee de la caché; el admin siempre consulta directo
  return onlyActive ? memo("cats", () => categoriesWithCount(true)) : categoriesWithCount(false);
}
function categoriesWithCount(onlyActive: boolean) {
  return db
    .select({
      id: categories.id, name: categories.name, slug: categories.slug, emoji: categories.emoji, icon: categories.icon, showInAll: categories.showInAll,
      position: categories.position, createdAt: categories.createdAt,
      count: sql<number>`count(${products.id})::int`,
    })
    .from(categories)
    .leftJoin(products, and(eq(products.categoryId, categories.id), onlyActive ? eq(products.active, true) : undefined))
    .groupBy(categories.id)
    .orderBy(asc(categories.position), asc(categories.name));
}

/**
 * El cliente nunca recibe la cantidad real de inventario: solo "hay" (99 = tope por producto) o "no hay" (0).
 * El stock real se valida en el servidor al crear el pedido.
 */
// El cliente no ve el inventario real: solo "hay" (99) o "agotado" (0)… salvo cuando quedan pocas unidades,
// para mostrar "¡Últimas unidades!" (también limita cuántas puede agregar al carrito).
const publicStock = (n: number) => (n <= 0 ? 0 : n <= LOW_STOCK ? n : 99);
/** Cantidad por talla con la misma regla (0, pocas unidades o 99) */
const publicSizeStock = (m: Record<string, number> | null | undefined) =>
  m && Object.keys(m).length ? Object.fromEntries(Object.entries(m).map(([k, n]) => [k, publicStock(n)])) : null;

const productColumns = {
  id: products.id, slug: products.slug, name: products.name, price: products.price, compareAt: products.compareAt, stock: products.stock,
  imageUrl: products.imageUrl, sizes: products.sizes, extras: products.extras, sizeStock: products.sizeStock, imageMime: products.imageMime, updatedAt: products.updatedAt, active: products.active,
  description: products.description, categoryId: products.categoryId,
  category: categories.name, emoji: categories.emoji, categorySlug: categories.slug,
};

export async function searchProducts(opts: { q?: string; category?: string; sort?: string; includeInactive?: boolean }) {
  if (opts.includeInactive) return searchProductsDb(opts);
  return memo(`search:${opts.q?.toLowerCase() ?? ""}|${opts.category ?? ""}|${opts.sort ?? ""}`, () => searchProductsDb(opts));
}
async function searchProductsDb(opts: { q?: string; category?: string; sort?: string; includeInactive?: boolean }) {
  const where: (SQL | undefined)[] = [];
  if (!opts.includeInactive) where.push(eq(products.active, true));
  if (opts.category) where.push(eq(categories.slug, opts.category));
  else if (!opts.q && !opts.includeInactive) where.push(sql`${categories.showInAll} IS NOT FALSE`); // "Todo": sin las categorías ocultas
  if (opts.q) {
    const term = `%${opts.q}%`;
    where.push(or(ilike(products.name, term), ilike(products.description, term), ilike(categories.name, term)));
  }
  const order =
    opts.sort === "precio-asc" ? asc(products.price)
    : opts.sort === "precio-desc" ? desc(products.price)
    : opts.sort === "nombre" ? asc(products.name)
    : desc(products.createdAt);

  const { description: _d, ...listColumns } = productColumns; // la lista no muestra la descripción
  const rows = await db.select(listColumns).from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...where)).orderBy(order);
  // Todas las fotos de cada producto (para que pasen solas en las tarjetas de la tienda)
  const pics = rows.length
    ? await db.select({ id: productImages.id, productId: productImages.productId, mime: productImages.mime }).from(productImages)
        .where(inArray(productImages.productId, rows.map((r) => r.id))).orderBy(asc(productImages.productId), asc(productImages.position))
    : [];
  return rows.map((r) => {
    const image = productImage(r);
    const own = pics.filter((x) => x.productId === r.id).map((x) => ({ src: `/api/images/p/${x.id}`, gif: x.mime === "image/gif" }));
    const images = own.length ? own : image ? [{ src: image, gif: r.imageMime === "image/gif" }] : [];
    return { ...r, image, images, stock: publicStock(r.stock), sizeStock: publicSizeStock(r.sizeStock) };
  });
}

export async function getProductBySlug(slug: string) {
  return memo(`slug:${slug}`, () => productBySlugDb(slug));
}
async function productBySlugDb(slug: string) {
  const [r] = await db.select(productColumns).from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.slug, slug), eq(products.active, true)));
  return r ? { ...r, image: productImage(r), stock: publicStock(r.stock), sizeStock: publicSizeStock(r.sizeStock) } : null;
}

/**
 * Novedades para el carrusel del inicio (automático):
 *  - "NEW": productos creados en los últimos N días.
 *  - "RESTOCK": productos que estaban agotados y volvieron a tener inventario en los últimos N días
 *    (la fecha la pone un trigger de la base de datos, sin intervención del admin).
 *  - "LOW": productos con pocas unidades (1 a LOW_STOCK) → "¡Últimas unidades!".
 * Los de últimas unidades tienen su propio cupo (no los desplazan los nuevos) y cada producto sale UNA sola vez:
 * si es nuevo/volvió y además tiene pocas unidades, es una sola tarjeta con las dos marcas.
 */
export async function getNovedades(limit = 12, lowLimit = 8) {
  return memo(`novedades:${limit}:${lowLimit}`, () => novedadesDb(limit, lowLimit));
}
async function novedadesDb(limit: number, lowLimit: number) {
  const days = Number(process.env.NOVEDADES_DIAS ?? 15);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const { description: _d, ...listColumns } = productColumns;
  const base = () => db.select({ ...listColumns, restockedAt: products.restockedAt, createdAt: products.createdAt })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id));
  const recent = sql`GREATEST(${products.createdAt}, COALESCE(${products.restockedAt}, ${products.createdAt}))`;
  const [events, lows] = await Promise.all([
    base().where(and(eq(products.active, true), sql`${products.stock} > 0`, sql`${categories.showInAll} IS NOT FALSE`,
      or(sql`${products.createdAt} >= ${since}`, sql`${products.restockedAt} >= ${since}`)))
      .orderBy(desc(recent)).limit(limit),
    base().where(and(eq(products.active, true), sql`${products.stock} > 0`, sql`${products.stock} <= ${LOW_STOCK}`, sql`${categories.showInAll} IS NOT FALSE`))
      .orderBy(asc(products.stock), desc(recent)).limit(lowLimit),
  ]);
  // Une sin repetir: primero lo nuevo/repuesto, luego las últimas unidades que no estén ya
  const seen = new Set<string>();
  const rows = [...events, ...lows].filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));

  return rows.map((r) => {
    // Si se repuso después de creado (y dentro de la ventana), se anuncia como "volvió"
    const restock = !!r.restockedAt && r.restockedAt >= since && r.restockedAt.getTime() - r.createdAt.getTime() > 60_000;
    const isNew = r.createdAt >= since;
    const kind = restock ? ("RESTOCK" as const) : isNew ? ("NEW" as const) : ("LOW" as const);
    const low = r.stock > 0 && r.stock <= LOW_STOCK;
    return { ...r, image: productImage(r), stock: publicStock(r.stock), sizeStock: publicSizeStock(r.sizeStock), kind, low };
  });
}

/** Fotos del producto en orden. Si aún no tiene galería, usa la imagen única de antes (portada o URL). */
export async function getProductGallery(p: { id: string; imageUrl: string | null; imageMime?: string | null; updatedAt?: Date }) {
  return memo(`gallery:${p.id}:${p.updatedAt ? new Date(p.updatedAt).getTime() : 0}`, () => productGalleryDb(p));
}
async function productGalleryDb(p: { id: string; imageUrl: string | null; imageMime?: string | null; updatedAt?: Date }) {
  const rows = await db.select({ id: productImages.id, mime: productImages.mime }).from(productImages).where(eq(productImages.productId, p.id)).orderBy(asc(productImages.position));
  if (rows.length) return rows.map((r) => ({ id: r.id, src: `/api/images/p/${r.id}`, gif: r.mime === "image/gif" }));
  const one = productImage(p);
  return one ? [{ id: "legacy", src: one, gif: p.imageMime === "image/gif" }] : [];
}
