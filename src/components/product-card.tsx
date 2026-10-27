import Link from "next/link";
import { formatCOP } from "@/lib/utils";
import { ProductImage } from "./product-image";
import { AddToCartButton } from "./add-to-cart";

export type CardProduct = { id: string; slug: string; name: string; price: number; stock: number; image: string | null; emoji?: string | null; category?: string | null };

export function ProductCard({ p }: { p: CardProduct }) {
  return (
    <div className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/producto/${p.slug}`} className="aspect-square overflow-hidden">
        <ProductImage src={p.image} alt={p.name} emoji={p.emoji} className="transition duration-300 group-hover:scale-105" />
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-4">
        {p.category && <span className="text-xs font-bold uppercase tracking-wide text-doshi-500">{p.category}</span>}
        <Link href={`/producto/${p.slug}`} className="line-clamp-2 font-bold leading-snug hover:text-doshi-700">{p.name}</Link>
        <div className="mt-auto flex items-end justify-between pt-3">
          <span className="text-lg font-black text-doshi-900">{formatCOP(p.price)}</span>
          {p.stock <= 0 ? <span className="badge bg-gray-100 text-gray-500">Agotado</span> : p.stock <= 5 ? <span className="badge bg-amber-100 text-amber-800">¡Quedan {p.stock}!</span> : null}
        </div>
        <AddToCartButton product={p} compact />
      </div>
    </div>
  );
}
