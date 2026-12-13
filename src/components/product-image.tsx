import { BrandImage } from "./logo";
import { CategoryIcon } from "./category-icon";
import { SmoothImg } from "./loading/smooth-img";

/** Muestra la foto del producto o, si no tiene, un placeholder con la mascota y el ícono de la categoría. */
export function ProductImage({ src, alt, category, className = "", soldOut = false }: { src: string | null; alt: string; emoji?: string | null; category?: string | null; className?: string; soldOut?: boolean }) {
  const img = <ImageOnly src={src} alt={alt} category={category} className={className} />;
  if (!soldOut) return img;
  return (
    <div className="relative h-full w-full">
      <div className="h-full w-full opacity-60 grayscale">{img}</div>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="-rotate-6 rounded-xl bg-gray-900/80 px-4 py-2 text-sm font-black uppercase tracking-widest text-white shadow-lg md:text-base">Sin stock</span>
      </div>
    </div>
  );
}

function ImageOnly({ src, alt, category, className = "" }: { src: string | null; alt: string; category?: string | null; className?: string }) {
  if (src) {
    return <SmoothImg src={src} alt={alt} className={`object-cover ${className}`} />;
  }
  return (
    <div className={`relative flex h-full w-full items-center justify-center bg-gradient-to-br from-doshi-100 via-doshi-50 to-pink-50 ${className}`}>
      <BrandImage place="placeholder" className="opacity-90" />
      {category && <span className="absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-doshi-600 shadow-sm"><CategoryIcon name={category} className="h-5 w-5" /></span>}
    </div>
  );
}
