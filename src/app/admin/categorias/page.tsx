import Link from "next/link";
import { getCategoriesWithCount } from "@/lib/queries";
import { CategoryRow, NewCategoryForm } from "./category-forms";

export default async function AdminCategories() {
  const cats = await getCategoriesWithCount(false);
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-black text-doshi-950">Categorías</h1>
        <p className="text-sm text-gray-500">Aparecen en el menú lateral de la tienda, ordenadas por “posición”. Toca el ícono para elegir otro; si lo dejas en “Automático” se pone solo según el nombre. Después de cambiarlo, dale <b>Guardar</b>.</p>
      </div>
      <NewCategoryForm nextPosition={cats.length} />
      <div className="card divide-y divide-gray-100">
        <div className="hidden grid-cols-[64px_1fr_80px_auto] gap-3 px-4 py-3 text-xs font-bold uppercase text-gray-500 sm:grid"><span>Ícono</span><span>Nombre</span><span>Posición</span><span className="w-40 text-right">Acciones</span></div>
        {cats.map((c) => (
          <div key={c.id}>
            <CategoryRow c={c} />
            <div className="px-4 pb-2 text-xs text-gray-400">{c.count} producto(s){c.showInAll === false && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">Oculta en la página principal</span>} · <Link href={`/admin/productos?categoria=${c.id}`} className="text-doshi-600 hover:underline">ver productos</Link></div>
          </div>
        ))}
        {cats.length === 0 && <p className="p-8 text-center text-gray-500">Aún no hay categorías.</p>}
      </div>
    </div>
  );
}
