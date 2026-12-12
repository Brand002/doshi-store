import { safeProductsBack } from "@/lib/utils";
import { asc } from "drizzle-orm";
import { db, categories } from "@/db";
import { ProductForm } from "../product-form";

export default async function NewProduct({ searchParams }: { searchParams: { volver?: string } }) {
  const cats = await db.select().from(categories).orderBy(asc(categories.position), asc(categories.name));
  const back = safeProductsBack(searchParams.volver);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black text-doshi-950">Nuevo producto</h1>
      {/* Si vienes de una categoría (ej. Botones), el producto nuevo ya sale con esa categoría */}
      <ProductForm categories={cats} back={back} defaultCategory={cats.find((c) => back?.includes(`categoria=${c.id}`))?.id} />
    </div>
  );
}
