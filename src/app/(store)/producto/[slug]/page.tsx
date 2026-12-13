import { CategoryIcon } from "@/components/category-icon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getProductGallery } from "@/lib/queries";
import { ProductGallery } from "@/components/product-gallery";
import { formatCOP, isLowStock } from "@/lib/utils";
import { wompiOffered } from "@/lib/transfer";
import { AddToCartButton } from "@/components/add-to-cart";
import { offered } from "@/lib/extras";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const p = await getProductBySlug(params.slug);
  return { title: p?.name ?? "Producto" };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const wompi = await wompiOffered();
  const p = await getProductBySlug(params.slug);
  if (!p) notFound();
  const gallery = await getProductGallery(p);
  return (
    <div>
      <nav className="mb-4 text-sm text-gray-500">
        <Link href="/" className="hover:text-doshi-700">Inicio</Link>
        {p.categorySlug && <> / <Link href={`/?categoria=${p.categorySlug}`} className="hover:text-doshi-700">{p.category}</Link></>}
        {" / "}<span className="text-gray-800">{p.name}</span>
      </nav>
      <div className="grid gap-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <ProductGallery images={gallery} alt={p.name} category={p.category} soldOut={p.stock <= 0} />
        <div className="flex flex-col">
          {p.category && <span className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-doshi-500"><CategoryIcon name={p.category} className="h-4 w-4" />{p.category}</span>}
          <h1 className="mt-1 text-3xl font-black text-doshi-950 md:text-4xl">{p.name}</h1>
          <p className="mt-4 text-3xl font-black text-doshi-700">{formatCOP(p.price)}</p>
          {isLowStock(p.stock) && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1.5 text-sm font-black text-white">
              🔥 ¡Últimas unidades! {p.stock === 1 ? "Queda solo 1" : `Quedan ${p.stock}`}
            </p>
          )}
          <div className="mt-6 max-w-sm"><AddToCartButton product={p} /></div>
          {(() => { const o = offered(p.extras); const parts = [o.firma !== undefined && `✍️ firmado${o.firma ? ` (+${formatCOP(o.firma)})` : " (gratis)"}`, o.dedica !== undefined && `💌 con dedicatoria${o.dedica ? ` (+${formatCOP(o.dedica)})` : " (gratis)"}`].filter(Boolean);
            return parts.length ? <p className="mt-3 max-w-sm rounded-xl bg-doshi-50 p-3 text-sm text-doshi-800">Puedes pedirlo {parts.join(" o ")}: lo marcas en el carrito.</p> : null; })()}
          <section className="mt-8 border-t border-doshi-100 pt-6">
            <h2 className="text-lg font-black text-doshi-900">Descripción</h2>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-gray-700">{p.description || "Este producto aún no tiene descripción."}</p>
          </section>
          <ul className="mt-8 space-y-2 text-sm text-gray-600">
            <li>{wompi ? "🔒 Pago seguro con Wompi: PSE, Visa, Mastercard y Nequi" : "🔒 Pago por transferencia Bre-B (QR o llave) desde cualquier banco o Nequi"}</li>
            <li>🚚 Envíos a toda Colombia</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
