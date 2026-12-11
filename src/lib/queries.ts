import "server-only";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db, categories, products, productImages } from "@/db";
import { productImage , LOW_STOCK } from "./utils";

export async function getCategoriesWithCount(onlyActive = true) {
  return db
    .select({
      id: categories.id, name: categories.name, slug: categories.slug, emoji: categories.emoji,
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

const productColumns = {
  id: products.id, slug: products.slug, name: products.name, price: products.price, stock: products.stock,
  imageUrl: products.imageUrl, sizes: products.sizes, imageMime: products.imageMime, updatedAt: products.updatedAt, active: products.active,
  description: products.description, categoryId: products.categoryId,
  category: categories.name, emoji: categories.emoji, categorySlug: categories.slug,
};

export async function searchProducts(opts: { q?: string; category?: string; sort?: string; includeInactive?: boolean }) {
  const where: (SQL | undefined)[] = [];
  if (!opts.includeInactive) where.push(eq(products.active, true));
  if (opts.category) where.push(eq(categories.slug, opts.category));
  if (opts.q) {
    const term = `%${opts.q}%`;
    where.push(or(ilike(products.name, term), ilike(products.description, term), ilike(categories.name, term)));
  }
  const order =
    opts.sort === "precio-asc" ? asc(products.price)
    : opts.sort === "precio-desc" ? desc(products.price)
    : opts.sort === "nombre" ? asc(products.name)
    : desc(products.createdAt);

  const rows = await db.select(productColumns).from(products)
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
    return { ...r, image, images, stock: publicStock(r.stock) };
  });
}

export async function getProductBySlug(slug: string) {
  const [r] = await db.select(productColumns).from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.slug, slug), eq(products.active, true)));
  return r ? { ...r, image: productImage(r), stock: publicStock(r.stock) } : null;
}

/**
 * Novedades para el carrusel del inicio (automático):
 *  - "NEW": productos creados en los últimos N días.
 *  - "RESTOCK": productos que estaban agotados y volvieron a tener inventario en los últimos N días
 *    (la fecha la pone un trigger de la base de datos, sin intervención del admin).
 * Solo productos visibles y con stock. Ordenados por el evento más reciente.
 */
export async function getNovedades(limit = 10) {
  const days = Number(process.env.NOVEDADES_DIAS ?? 15);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await db.select({ ...productColumns, restockedAt: products.restockedAt, createdAt: products.createdAt })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(
      eq(products.active, true),
      sql`${products.stock} > 0`,
      or(sql`${products.createdAt} >= ${since}`, sql`${products.restockedAt} >= ${since}`),
    ))
    .orderBy(desc(sql`GREATEST(${products.createdAt}, COALESCE(${products.restockedAt}, ${products.createdAt}))`))
    .limit(limit);

  return rows.map((r) => {
    // Si se repuso después de creado (y dentro de la ventana), se anuncia como "volvió"
    const restock = !!r.restockedAt && r.restockedAt >= since && r.restockedAt.getTime() - r.createdAt.getTime() > 60_000;
    return { ...r, image: productImage(r), stock: publicStock(r.stock), kind: restock ? ("RESTOCK" as const) : ("NEW" as const) };
  });
}

/** Fotos del producto en orden. Si aún no tiene galería, usa la imagen única de antes (portada o URL). */
export async function getProductGallery(p: { id: string; imageUrl: string | null; imageMime?: string | null; updatedAt?: Date }) {
  const rows = await db.select({ id: productImages.id, mime: productImages.mime }).from(productImages).where(eq(productImages.productId, p.id)).orderBy(asc(productImages.position));
  if (rows.length) return rows.map((r) => ({ id: r.id, src: `/api/images/p/${r.id}`, gif: r.mime === "image/gif" }));
  const one = productImage(p);
  return one ? [{ id: "legacy", src: one, gif: p.imageMime === "image/gif" }] : [];
}
