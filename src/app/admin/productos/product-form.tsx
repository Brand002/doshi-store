"use client";
import Link from "next/link";
import { useState } from "react";
import { useFormState } from "react-dom";
import { saveProductAction } from "@/app/actions/admin";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import { CategorySelect } from "@/components/forms/category-select";
import { GalleryManager, type GalleryItem } from "./gallery-manager";
import { fileToField } from "@/lib/upload-client";
import type { Category } from "@/db";

type P = { id: string; name: string; description: string; price: number; cost?: number | null; weight?: number | null; fragile?: boolean; stock: number; active: boolean; categoryId: string | null; imageUrl: string | null; sizes?: string | null; image: string | null; gallery: { id: string; src: string; gif?: boolean }[] };

export function ProductForm({ product, categories, back = null, defaultCategory }: { product?: P; categories: Category[]; back?: string | null; defaultCategory?: string }) {
  const [state, action] = useFormState(saveProductAction, undefined);
  // Fotos actuales: las de la galería o, en productos viejos, la única foto que tenían ("legacy")
  const [items, setItems] = useState<GalleryItem[]>(() =>
    (product?.gallery ?? []).filter((g) => g.id !== "legacy" || product?.image?.startsWith("/api/images/"))
      .map((g) => ({ key: g.id, kind: g.id === "legacy" ? "legacy" : "existing", id: g.id === "legacy" ? undefined : g.id, src: g.src, gif: g.gif })));
  const [sendErr, setSendErr] = useState<string | null>(null);

  // Antes de enviar: orden de la galería + fotos nuevas (ya recortadas en el navegador)
  async function submit(fd: FormData) {
    // Las fotos van como texto (base64, ~33% más grande) y el máximo por guardado es 5 MB: si hay muchos GIF nuevos, se guardan por partes
    const bytes = items.reduce((a, it) => a + (it.kind === "new" ? it.blob!.size : 0), 0);
    if (bytes > 15 * 1024 * 1024) { setSendErr(`Las fotos nuevas suman ${(bytes / 1048576).toFixed(1)} MB y el máximo por guardado es 15 MB (pasa con varios GIF pesados). Quita algunas, guarda, y luego agrégalas en otro guardado.`); return; }
    setSendErr(null);
    const gallery = [];
    for (const [i, it] of items.entries()) {
      if (it.kind === "existing") { gallery.push({ kind: "existing", id: it.id }); continue; }
      if (it.kind === "legacy") { gallery.push({ kind: "legacy" }); continue; }
      const field = `foto_${i}`;
      fd.append(field, await fileToField(it.blob!, it.blob!.type || "image/jpeg")); // como texto: evita el bloqueo 403 de Cloudflare
      gallery.push({ kind: "new", field });
    }
    fd.set("gallery", JSON.stringify(gallery));
    return action(fd);
  }

  return (
    <form action={submit} className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <input type="hidden" name="volver" value={back ?? ""} />
      {product && <input type="hidden" name="id" value={product.id} />}
      <section className="card space-y-4 p-6">
        <div><label className="label">Nombre</label><input name="name" required defaultValue={product?.name} className="input" /></div>
        <div><label className="label">Descripción</label><textarea name="description" rows={5} defaultValue={product?.description} className="input" /></div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <div><label className="label">Precio (COP)</label><input name="price" type="number" min={0} step={1} required defaultValue={product?.price} className="input" placeholder="35000" /></div>
          <div><label className="label" title="Lo que te cuesta 1 unidad. Solo lo ves tú; se usa en Finanzas para calcular la ganancia.">Costo de compra (COP) 🔒</label><input name="cost" type="number" min={0} step={1} defaultValue={product?.cost ?? ""} className="input" placeholder="Solo lo ves tú" /></div>
          <div><label className="label" title="Peso de 1 unidad ya empacada, en gramos. Se suma con los demás productos del pedido para calcular el envío.">Peso (gramos) 📦</label><input name="weight" type="number" min={1} max={50000} step={1} defaultValue={product?.weight ?? ""} className="input" placeholder="Ej. 350" /></div>
          <div><label className="label">Stock</label><input name="stock" type="number" min={0} step={1} required defaultValue={product?.stock ?? 0} className="input" /></div>
          <div><label className="label">Categoría</label>
            <CategorySelect name="categoryId" label="Categoría" defaultValue={product?.categoryId ?? defaultCategory ?? ""}
              options={[{ value: "", label: "Sin categoría", kind: "none" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
          </div>
        </div>
        <div>
          <label className="label">Tallas <span className="font-normal text-gray-500">(opcional)</span></label>
          <input name="sizes" defaultValue={product?.sizes ?? ""} className="input" placeholder="Ej: S, M, L, XL" />
          <p className="mt-1 text-xs text-gray-500">Sepáralas con comas. El cliente deberá escoger una. En <b>Camisetas</b>, si lo dejas vacío se usan S, M, L, XL y XXL.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="h-4 w-4 accent-doshi-600" /> Visible en la tienda</label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="fragile" defaultChecked={product?.fragile ?? false} className="mt-0.5 h-4 w-4 accent-doshi-600" />
          <span><b>Producto frágil</b> <span className="text-gray-500">(mugs, pósters, vidrio…): la guía de envío sale marcada “FRÁGIL” y el pedido te avisa al alistar.</span></span></label>
      </section>

      <aside className="card h-fit space-y-4 p-6">
        <h2 className="font-black">Fotos del producto</h2>
        <GalleryManager items={items} setItems={setItems} />
        {sendErr && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{sendErr}</p>}
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-gray-600">Usar una URL de imagen (opcional)</summary>
          <input name="imageUrl" type="url" defaultValue={product?.imageUrl ?? ""} className="input mt-2" placeholder="https://…" />
          <p className="mt-1 text-xs text-gray-500">Solo se usa si el producto no tiene fotos subidas.</p>
        </details>
        <FormMessage state={state} />
        <SubmitButton pendingText="Guardando…">{product ? "Guardar cambios" : "Crear producto"}</SubmitButton>
        <Link href={back ?? "/admin/productos"} className="btn-ghost w-full">Cancelar</Link>
      </aside>
    </form>
  );
}
