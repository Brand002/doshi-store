"use client";
import Link from "next/link";
import { useState } from "react";
import { useFormState } from "react-dom";
import { saveProductAction } from "@/app/actions/admin";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { GalleryManager, type GalleryItem } from "./gallery-manager";
import type { Category } from "@/db";

type P = { id: string; name: string; description: string; price: number; stock: number; active: boolean; categoryId: string | null; imageUrl: string | null; sizes?: string | null; image: string | null; gallery: { id: string; src: string }[] };

export function ProductForm({ product, categories }: { product?: P; categories: Category[] }) {
  const [state, action] = useFormState(saveProductAction, undefined);
  // Fotos actuales: las de la galería o, en productos viejos, la única foto que tenían ("legacy")
  const [items, setItems] = useState<GalleryItem[]>(() =>
    (product?.gallery ?? []).filter((g) => g.id !== "legacy" || product?.image?.startsWith("/api/images/"))
      .map((g) => ({ key: g.id, kind: g.id === "legacy" ? "legacy" : "existing", id: g.id === "legacy" ? undefined : g.id, src: g.src })));

  // Antes de enviar: orden de la galería + fotos nuevas (ya recortadas en el navegador)
  function submit(fd: FormData) {
    const gallery = items.map((it, i) => {
      if (it.kind === "existing") return { kind: "existing", id: it.id };
      if (it.kind === "legacy") return { kind: "legacy" };
      const field = `foto_${i}`;
      fd.append(field, new File([it.blob!], `${field}.jpg`, { type: it.blob!.type || "image/jpeg" }));
      return { kind: "new", field };
    });
    fd.set("gallery", JSON.stringify(gallery));
    return action(fd);
  }

  return (
    <form action={submit} className="grid gap-6 lg:grid-cols-[1fr_360px]">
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
        <div>
          <label className="label">Tallas <span className="font-normal text-gray-500">(opcional)</span></label>
          <input name="sizes" defaultValue={product?.sizes ?? ""} className="input" placeholder="Ej: S, M, L, XL" />
          <p className="mt-1 text-xs text-gray-500">Sepáralas con comas. El cliente deberá escoger una. En <b>Camisetas</b>, si lo dejas vacío se usan S, M, L, XL y XXL.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="h-4 w-4 accent-doshi-600" /> Visible en la tienda</label>
      </section>

      <aside className="card h-fit space-y-4 p-6">
        <h2 className="font-black">Fotos del producto</h2>
        <GalleryManager items={items} setItems={setItems} />
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-gray-600">Usar una URL de imagen (opcional)</summary>
          <input name="imageUrl" type="url" defaultValue={product?.imageUrl ?? ""} className="input mt-2" placeholder="https://…" />
          <p className="mt-1 text-xs text-gray-500">Solo se usa si el producto no tiene fotos subidas.</p>
        </details>
        <FormMessage state={state} />
        <SubmitButton pendingText="Guardando…">{product ? "Guardar cambios" : "Crear producto"}</SubmitButton>
        <Link href="/admin/productos" className="btn-ghost w-full">Cancelar</Link>
      </aside>
    </form>
  );
}
