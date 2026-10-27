import { DoshiMark } from "./logo";

/** Muestra la foto del producto o, si no tiene, un placeholder con la mascota y el emoji de la categoría. */
export function ProductImage({ src, alt, emoji, className = "" }: { src: string | null; alt: string; emoji?: string | null; className?: string }) {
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
