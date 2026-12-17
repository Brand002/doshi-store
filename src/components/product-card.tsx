import Link from "next/link";
import { formatCOP, isLowStock } from "@/lib/utils";
import { CardImages, type CardPic } from "./card-images";
import { AddToCartButton } from "./add-to-cart";
import { PriceTag, discountPct } from "./price-tag";

export type CardProduct = { id: string; slug: string; name: string; price: number; compareAt?: number | null; stock: number; image: string | null; emoji?: string | null; category?: string | null; categorySlug?: string | null; sizes?: string | null; images?: CardPic[]; extras?: import("@/lib/extras").ProductExtras | null; sizeStock?: Record<string, number> | null };

export function ProductCard({ p, slideMs = 2000 }: { p: CardProduct; slideMs?: number }) {
  return (
    <div className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/producto/${p.slug}`} className="relative block">
        {discountPct(p.price, p.compareAt) && (
          <span className="absolute right-2 top-2 z-10 rounded-full bg-pink-500 px-2.5 py-1 text-[11px] font-black text-white shadow-md">🏷️ Oferta</span>
        )}
        {isLowStock(p.stock) && (
          <span className="absolute left-2 top-2 z-10 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-black text-white shadow-md">🔥 ¡Últimas unidades!</span>
        )}
        <CardImages images={p.images ?? (p.image ? [{ src: p.image }] : [])} alt={p.name} category={p.category} soldOut={p.stock <= 0} intervalMs={slideMs} className="transition duration-300 group-hover:scale-105" />
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-4">
        {p.category && <span className="text-xs font-bold uppercase tracking-wide text-doshi-500">{p.category}</span>}
        <Link href={`/producto/${p.slug}`} className="line-clamp-2 font-bold leading-snug hover:text-doshi-700">{p.name}</Link>
        <div className="mt-auto flex items-end justify-between pt-3">
          <PriceTag price={p.price} compareAt={p.compareAt} />
        </div>
        {/* Al botón (componente del navegador) solo le llega lo que usa: la página pesa menos */}
        <AddToCartButton product={{ id: p.id, slug: p.slug, name: p.name, price: p.price, stock: p.stock, image: p.image, sizes: p.sizes, category: p.category, categorySlug: p.categorySlug, extras: p.extras, sizeStock: p.sizeStock }} compact />
      </div>
    </div>
  );
}
