import "server-only";
import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, categories, products } from "@/db";
import { productImage } from "./utils";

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
const publicStock = (n: number) => (n > 0 ? 99 : 0);

const productColumns = {
  id: products.id, slug: products.slug, name: products.name, price: products.price, stock: products.stock,
  imageUrl: products.imageUrl, imageMime: products.imageMime, updatedAt: products.updatedAt, active: products.active,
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
  return rows.map((r) => ({ ...r, image: productImage(r), stock: publicStock(r.stock) }));
}

export async function getProductBySlug(slug: string) {
  const [r] = await db.select(productColumns).from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.slug, slug), eq(products.active, true)));
  return r ? { ...r, image: productImage(r), stock: publicStock(r.stock) } : null;
}
