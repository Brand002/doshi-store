import Link from "next/link";
import { and, asc, desc, eq, ilike, isNull, lte, or, type SQL } from "drizzle-orm";
import { db, categories, products } from "@/db";
import { formatCOP, productImage, LOW_STOCK } from "@/lib/utils";
import { ProductImage } from "@/components/product-image";
import { PlusIcon, SearchIcon } from "@/components/icons";
import { CategoryIcon } from "@/components/category-icon";
import { CategorySelect } from "@/components/forms/category-select";
import { deleteProductAction, toggleProductAction } from "@/app/actions/admin";
import { ConfirmButton } from "../confirm-button";
import { SlideSpeed } from "./slide-speed";
import { getCardSlideMs } from "@/lib/store-settings";

type SP = { q?: string; categoria?: string; stock?: string; ok?: string };

export default async function AdminProducts({ searchParams }: { searchParams: SP }) {
  const where: (SQL | undefined)[] = [];
  if (searchParams.q) where.push(or(ilike(products.name, `%${searchParams.q}%`), ilike(products.description, `%${searchParams.q}%`)));
  if (searchParams.categoria === "sin") where.push(isNull(products.categoryId));
  else if (searchParams.categoria) where.push(eq(products.categoryId, searchParams.categoria));
  if (searchParams.stock === "bajo") where.push(lte(products.stock, LOW_STOCK));

  const [rows, cats, slideMs] = await Promise.all([
    db.select({
      id: products.id, name: products.name, slug: products.slug, price: products.price, stock: products.stock, active: products.active,
      imageUrl: products.imageUrl, imageMime: products.imageMime, updatedAt: products.updatedAt, category: categories.name, emoji: categories.emoji,
    }).from(products).leftJoin(categories, eq(products.categoryId, categories.id)).where(and(...where)).orderBy(desc(products.createdAt)),
    db.select().from(categories).orderBy(asc(categories.position), asc(categories.name)),
    getCardSlideMs(),
  ]);
  const currentCat = cats.find((c) => c.id === searchParams.categoria);
  // Al editar o crear, el producto vuelve a esta misma lista (categoría, búsqueda o filtro de stock)
  const listQs = new URLSearchParams(Object.entries({ q: searchParams.q, categoria: searchParams.categoria, stock: searchParams.stock }).filter(([, v]) => v) as [string, string][]).toString();
  const back = encodeURIComponent(`/admin/productos${listQs ? `?${listQs}` : ""}`);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-doshi-950">Productos {currentCat && <span className="inline-flex items-center gap-2 text-doshi-500">· <CategoryIcon name={currentCat.name} className="h-7 w-7" />{currentCat.name}</span>}</h1>
          <p className="text-sm text-gray-500">{rows.length} resultado(s)</p>
        </div>
        <Link href={`/admin/productos/nuevo?volver=${back}`} className="btn-primary"><PlusIcon className="h-4 w-4" /> Nuevo producto</Link>
      </div>
      {searchParams.ok && <p className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">Producto guardado ✔</p>}

      <SlideSpeed initial={slideMs} />

      <form className="card flex flex-wrap gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input name="q" defaultValue={searchParams.q} placeholder="Buscar producto…" className="input pl-9" />
        </div>
        <CategorySelect name="categoria" label="Categoría" defaultValue={searchParams.categoria ?? ""} className="w-full sm:w-56"
          options={[{ value: "", label: "Todas las categorías", kind: "all" }, ...cats.map((c) => ({ value: c.id, label: c.name })), { value: "sin", label: "Sin categoría", kind: "none" }]} />
        <select name="stock" defaultValue={searchParams.stock ?? ""} className="input w-auto">
          <option value="">Todo el stock</option><option value="bajo">Stock bajo (≤{LOW_STOCK})</option>
        </select>
        <button className="btn-secondary">Filtrar</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50"><tr><th className="th">Producto</th><th className="th">Categoría</th><th className="th text-right">Precio</th><th className="th text-right">Stock</th><th className="th">Estado</th><th className="th text-right">Acciones</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-doshi-50/40">
                <td className="td">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg"><ProductImage src={productImage(p)} alt={p.name} /></div>
                    <Link href={`/admin/productos/${p.id}?volver=${back}`} className="font-bold hover:text-doshi-700">{p.name}</Link>
                  </div>
                </td>
                <td className="td text-gray-600">{p.category ? <span className="inline-flex items-center gap-1.5"><CategoryIcon name={p.category} className="h-4 w-4 text-doshi-600" />{p.category}</span> : <span className="text-gray-400">Sin categoría</span>}</td>
                <td className="td text-right font-bold">{formatCOP(p.price)}</td>
                <td className={`td text-right font-bold ${p.stock <= 0 ? "text-red-600" : p.stock <= LOW_STOCK ? "text-amber-600" : ""}`}>{p.stock}{p.stock > 0 && p.stock <= LOW_STOCK && <span className="ml-1 text-[10px] font-semibold" title="La tienda muestra ¡Últimas unidades!">🔥</span>}</td>
                <td className="td">
                  <form action={toggleProductAction}><input type="hidden" name="id" value={p.id} />
                    <button className={`badge ${p.active ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-600"}`} title="Clic para cambiar">{p.active ? "Visible" : "Oculto"}</button>
                  </form>
                </td>
                <td className="td">
                  <div className="flex justify-end gap-2">
                    <Link href={`/admin/productos/${p.id}?volver=${back}`} className="btn-secondary px-3 py-1.5 text-xs">Editar</Link>
                    <form action={deleteProductAction}><input type="hidden" name="id" value={p.id} />
                      <ConfirmButton message={`¿Eliminar “${p.name}”? Esta acción no se puede deshacer.`} className="btn-danger px-3 py-1.5 text-xs">Eliminar</ConfirmButton>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="td py-10 text-center text-gray-500">No hay productos con esos filtros.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
