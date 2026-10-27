import { asc } from "drizzle-orm";
import { db, categories } from "@/db";
import { ProductForm } from "../product-form";

export default async function NewProduct() {
  const cats = await db.select().from(categories).orderBy(asc(categories.position), asc(categories.name));
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black text-doshi-950">Nuevo producto</h1>
      <ProductForm categories={cats} />
    </div>
  );
}
