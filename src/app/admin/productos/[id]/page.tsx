import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, categories, products } from "@/db";
import { productImage } from "@/lib/utils";
import { getProductGallery } from "@/lib/queries";
import { deleteProductAction } from "@/app/actions/admin";
import { ProductForm } from "../product-form";
import { ConfirmButton } from "../../confirm-button";

export default async function EditProduct({ params }: { params: { id: string } }) {
  const [p] = await db.select({
    id: products.id, name: products.name, description: products.description, price: products.price, stock: products.stock,
    cost: products.cost, weight: products.weight, fragile: products.fragile, // costo, peso y frágil también se editan
    active: products.active, categoryId: products.categoryId, sizes: products.sizes, imageUrl: products.imageUrl, imageMime: products.imageMime, updatedAt: products.updatedAt,
  }).from(products).where(eq(products.id, params.id));
  if (!p) notFound();
  const gallery = await getProductGallery(p);
  const cats = await db.select().from(categories).orderBy(asc(categories.position), asc(categories.name));
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-black text-doshi-950">Editar producto</h1>
        <form action={deleteProductAction}><input type="hidden" name="id" value={p.id} />
          <ConfirmButton message={`¿Eliminar “${p.name}”?`} className="btn-danger">Eliminar</ConfirmButton>
        </form>
      </div>
      <ProductForm product={{ ...p, image: productImage(p), gallery }} categories={cats} />
    </div>
  );
}
