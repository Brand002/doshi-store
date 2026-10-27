"use client";
import Link from "next/link";
import { useState } from "react";
import { useFormState } from "react-dom";
import { saveProductAction } from "@/app/actions/admin";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { ProductImage } from "@/components/product-image";
import type { Category } from "@/db";

type P = { id: string; name: string; description: string; price: number; stock: number; active: boolean; categoryId: string | null; imageUrl: string | null; image: string | null };

export function ProductForm({ product, categories }: { product?: P; categories: Category[] }) {
  const [state, action] = useFormState(saveProductAction, undefined);
  const [preview, setPreview] = useState<string | null>(product?.image ?? null);

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      {product && <input type="hidden" name="id" value={product.id} />}
      <section className="card space-y-4 p-6">
        <div><label className="label">Nombre</label><input name="name" required defaultValue={product?.name} className="input" /></div>
        <div><label className="label">Descripción</label><textarea name="description" rows={5} defaultValue={product?.description} className="input" /></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className="label">Precio (COP)</label><input name="price" type="number" min={0} step={1} required defaultValue={product?.price} className="input" placeholder="35000" /></div>
          <div><label className="label">Stock</label><input name="stock" type="number" min={0} step={1} required defaultValue={product?.stock ?? 0} className="input" /></div>
          <div><label className="label">Categoría</label>
            <select name="categoryId" defaultValue={product?.categoryId ?? ""} className="input">
              <option value="">Sin categoría</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="h-4 w-4 accent-doshi-600" /> Visible en la tienda</label>
      </section>

      <aside className="card h-fit space-y-4 p-6">
        <h2 className="font-black">Imagen</h2>
        <div className="aspect-square overflow-hidden rounded-xl border border-doshi-100"><ProductImage src={preview} alt="Vista previa" /></div>
        <div>
          <label className="label">Subir imagen (máx. 3 MB)</label>
          <input name="image" type="file" accept="image/*" className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-doshi-100 file:px-3 file:py-2 file:font-bold file:text-doshi-800"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) setPreview(URL.createObjectURL(f)); }} />
        </div>
        <div><label className="label">…o URL de imagen</label><input name="imageUrl" type="url" defaultValue={product?.imageUrl ?? ""} className="input" placeholder="https://…" onChange={(e) => e.target.value && setPreview(e.target.value)} /></div>
        {product?.image && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="removeImage" className="accent-red-600" /> Quitar imagen subida</label>}
        <FormMessage state={state} />
        <SubmitButton pendingText="Guardando…">{product ? "Guardar cambios" : "Crear producto"}</SubmitButton>
        <Link href="/admin/productos" className="btn-ghost w-full">Cancelar</Link>
      </aside>
    </form>
  );
}
