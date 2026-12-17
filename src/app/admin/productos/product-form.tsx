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
import type { ProductExtras, SizeWeights } from "@/lib/extras";
import { DEFAULT_SHIRT_SIZES, parseSizes } from "@/lib/sizes";

type P = { id: string; name: string; description: string; price: number; compareAt?: number | null; cost?: number | null; weight?: number | null; fragile?: boolean; extras?: ProductExtras | null; sizeWeights?: SizeWeights | null; sizeStock?: Record<string, number> | null; stock: number; active: boolean; categoryId: string | null; imageUrl: string | null; sizes?: string | null; image: string | null; gallery: { id: string; src: string; gif?: boolean }[] };

export function ProductForm({ product, categories, back = null, defaultCategory }: { product?: P; categories: Category[]; back?: string | null; defaultCategory?: string }) {
  const [state, action] = useFormState(saveProductAction, undefined);
  // Fotos actuales: las de la galería o, en productos viejos, la única foto que tenían ("legacy")
  const [items, setItems] = useState<GalleryItem[]>(() =>
    (product?.gallery ?? []).filter((g) => g.id !== "legacy" || product?.image?.startsWith("/api/images/"))
      .map((g) => ({ key: g.id, kind: g.id === "legacy" ? "legacy" : "existing", id: g.id === "legacy" ? undefined : g.id, src: g.src, gif: g.gif })));
  const [sendErr, setSendErr] = useState<string | null>(null);
  // Tallas y categoría en vivo: para pedir el peso de cada talla
  const [sizesText, setSizesText] = useState(product?.sizes ?? "");
  const [catId, setCatId] = useState(product?.categoryId ?? defaultCategory ?? "");
  const isShirtCat = /camiset/i.test(categories.find((c) => c.id === catId)?.name ?? "") || /camiset/i.test(categories.find((c) => c.id === catId)?.slug ?? "");
  const typed = parseSizes(sizesText);
  const sizeList = typed.length ? typed : isShirtCat ? DEFAULT_SHIRT_SIZES : [];
  // Cantidad por talla
  const [perSize, setPerSize] = useState(!!product?.sizeStock && Object.keys(product.sizeStock).length > 0);
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(product?.sizeStock ?? {}).map(([k, v]) => [k, String(v)])));
  const sizeTotal = sizeList.reduce((a, s) => a + (Math.max(0, Math.round(Number(qty[s] || 0))) || 0), 0);
  const usePerSize = perSize && sizeList.length > 0;
  const [firmaOn, setFirmaOn] = useState(product?.extras?.firma?.on ?? false);
  const [dedicaOn, setDedicaOn] = useState(product?.extras?.dedica?.on ?? false);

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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div><label className="label">Precio (COP)</label><input name="price" type="number" min={0} step={1} required defaultValue={product?.price} className="input" placeholder="35000" /></div>
          <div><label className="label" title="Para promociones: el precio de antes, que se muestra tachado al lado del precio actual con el % de descuento. Déjalo vacío si no hay promoción.">Precio antes (promo) 🏷️</label><input name="compareAt" type="number" min={0} step={1} defaultValue={product?.compareAt ?? ""} className="input" placeholder="Vacío = sin promo" /></div>
          <div><label className="label" title="Lo que te cuesta 1 unidad. Solo lo ves tú; se usa en Finanzas para calcular la ganancia.">Costo de compra (COP) 🔒</label><input name="cost" type="number" min={0} step={1} defaultValue={product?.cost ?? ""} className="input" placeholder="Solo lo ves tú" /></div>
          <div><label className="label" title="Peso de 1 unidad ya empacada, en gramos. Se suma con los demás productos del pedido para calcular el envío.">Peso (gramos) 📦</label><input name="weight" type="number" min={1} max={50000} step={1} defaultValue={product?.weight ?? ""} className="input" placeholder="Ej. 350" /></div>
          <div><label className="label">Stock{usePerSize && <span className="font-normal text-gray-500"> (suma)</span>}</label>
            {usePerSize
              ? <><input type="hidden" name="stock" value={sizeTotal} /><div className="input bg-gray-50 font-bold text-gray-700" title="Es la suma de las cantidades por talla">{sizeTotal}</div></>
              : <input name="stock" type="number" min={0} step={1} required defaultValue={product?.stock ?? 0} className="input" />}
          </div>
          <div><label className="label">Categoría</label>
            <CategorySelect name="categoryId" label="Categoría" defaultValue={product?.categoryId ?? defaultCategory ?? ""} onChange={setCatId}
              options={[{ value: "", label: "Sin categoría", kind: "none" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
          </div>
        </div>
        <div>
          <label className="label">Tallas <span className="font-normal text-gray-500">(opcional)</span></label>
          <input name="sizes" value={sizesText} onChange={(e) => setSizesText(e.target.value)} className="input" placeholder="Ej: S, M, L, XL" />
          <p className="mt-1 text-xs text-gray-500">Sepáralas con comas. El cliente deberá escoger una. En <b>Camisetas</b>, si lo dejas vacío se usan S, M, L, XL y XXL.</p>
        </div>
        {sizeList.length > 0 && (
          <div className="rounded-2xl border border-doshi-100 bg-doshi-50/50 p-4">
            <input type="hidden" name="size_list" value={sizeList.join(",")} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-doshi-950">👕 Por talla</p>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" name="size_stock_on" checked={perSize} onChange={(e) => setPerSize(e.target.checked)} className="h-4 w-4 accent-doshi-600" />
                Controlar cantidad por talla
              </label>
            </div>
            <p className="mt-0.5 text-xs text-gray-500">
              <b>Peso</b> (gramos, opcional): para el envío se usa el de la talla comprada; vacío = peso general ({product?.weight ? `${product.weight} g` : "el de arriba"}).
              {perSize ? <> <b>Cantidad</b>: unidades de cada talla; la talla en 0 sale como <i>agotada</i> y el stock total es la suma.</> : <> Activa la casilla si quieres llevar unidades por talla.</>}
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[320px] text-sm">
                <thead><tr className="text-xs text-gray-500"><th className="pb-1 text-left font-semibold">Talla</th><th className="pb-1 font-semibold">Peso (g)</th>{perSize && <th className="pb-1 font-semibold">Cantidad</th>}</tr></thead>
                <tbody>
                  {sizeList.map((s) => (
                    <tr key={s}>
                      <td className="py-1 pr-2 font-black text-doshi-800">{s}</td>
                      <td className="px-1 py-1"><input name={`sw_${s}`} type="number" min={1} max={50000} step={1} defaultValue={product?.sizeWeights?.[s] ?? ""} className="input px-2 text-center" placeholder="g" /></td>
                      {perSize && <td className="px-1 py-1"><input name={`ss_${s}`} type="number" min={0} step={1} value={qty[s] ?? ""} onChange={(e) => setQty((q) => ({ ...q, [s]: e.target.value }))} className="input px-2 text-center" placeholder="0" /></td>}
                    </tr>
                  ))}
                </tbody>
                {perSize && <tfoot><tr><td colSpan={2} className="pt-1 text-right text-xs font-semibold text-gray-500">Total</td><td className="pt-1 text-center font-black text-doshi-900">{sizeTotal}</td></tr></tfoot>}
              </table>
            </div>
          </div>
        )}
        <div className="rounded-2xl border border-doshi-100 p-4">
          <p className="text-sm font-bold text-doshi-950">✍️ Personalización que el cliente puede pedir</p>
          <p className="mt-0.5 text-xs text-gray-500">Si la activas, en el carrito el cliente puede marcarla. El recargo es por unidad; si lo dejas vacío es <b>gratis</b>. La verás al alistar el pedido.</p>
          <div className="mt-3 space-y-3">
            {([["firma", "Firma", firmaOn, setFirmaOn, product?.extras?.firma?.price], ["dedica", "Dedicatoria (el cliente escribe el texto)", dedicaOn, setDedicaOn, product?.extras?.dedica?.price]] as const).map(([k, label, on, setOn, price]) => (
              <div key={k} className="flex flex-wrap items-center gap-3">
                <label className="flex min-w-48 flex-1 items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" name={`${k}_on`} checked={on} onChange={(e) => setOn(e.target.checked)} className="h-4 w-4 accent-doshi-600" />
                  {label} <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${on ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{on ? "Visible" : "Oculta"}</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Recargo $</span>
                  <input name={`${k}_price`} type="number" min={0} step={100} defaultValue={price ?? ""} readOnly={!on} className={`input w-32 ${on ? "" : "opacity-50"}`} placeholder="Gratis" />
                </div>
              </div>
            ))}
          </div>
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
