import { DoshiMark } from "./logo";

/** Muestra la foto del producto o, si no tiene, un placeholder con la mascota y el emoji de la categoría. */
export function ProductImage({ src, alt, emoji, className = "", soldOut = false }: { src: string | null; alt: string; emoji?: string | null; className?: string; soldOut?: boolean }) {
  const img = <ImageOnly src={src} alt={alt} emoji={emoji} className={`${className} ${soldOut ? "opacity-60 grayscale" : ""}`} />;
  if (!soldOut) return img;
  return (
    <div className="relative h-full w-full">
      {img}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="-rotate-6 rounded-xl bg-gray-900/80 px-4 py-2 text-sm font-black uppercase tracking-widest text-white shadow-lg md:text-base">Sin stock</span>
      </div>
    </div>
  );
}

function ImageOnly({ src, alt, emoji, className = "" }: { src: string | null; alt: string; emoji?: string | null; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={`h-full w-full object-cover ${className}`} loading="lazy" />;
  }
  return (
    <div className={`relative flex h-full w-full items-center justify-center bg-gradient-to-br from-doshi-100 via-doshi-50 to-pink-50 ${className}`}>
      <DoshiMark className="h-1/2 w-1/2 opacity-90" />
      {emoji && <span className="absolute bottom-2 right-3 text-2xl">{emoji}</span>}
    </div>
  );
}
