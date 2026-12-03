"use client";
import { useEffect, useRef, useState } from "react";
import { ProductImage } from "./product-image";

export type CardPic = { src: string; gif?: boolean };

/**
 * Fotos de la tarjeta del producto: si tiene varias, pasan solas cada cierto tiempo
 * (el tiempo se ajusta en Admin › Productos; solo mientras la tarjeta está en pantalla).
 */
export function CardImages({ images, alt, category, soldOut, className = "", intervalMs = 2000 }: { images: CardPic[]; alt: string; category?: string | null; soldOut?: boolean; className?: string; intervalMs?: number }) {
  const [i, setI] = useState(0);
  const [loaded, setLoaded] = useState(1); // cuántas fotos ya se montaron (se cargan a medida que se necesitan)
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Fotos que ya terminaron de bajar: solo se muestra (y se pasa a) una foto lista, así nunca se ve un hueco
  const [ready, setReady] = useState<Set<number>>(() => new Set());
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const mark = (k: number) => setReady((s) => (s.has(k) ? s : new Set(s).add(k)));
  const n = images.length;

  useEffect(() => {
    if (n < 2 || !ref.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [n]);

  useEffect(() => {
    if (n < 2 || !visible || intervalMs <= 0) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    setLoaded((l) => Math.max(l, 2)); // precarga la siguiente
    const t = setInterval(() => setI((v) => {
      const next = (v + 1) % n;
      setLoaded((l) => Math.max(l, Math.min(n, next + 2)));
      return readyRef.current.has(next) ? next : v;
    }), intervalMs);
    return () => clearInterval(t);
  }, [n, visible, intervalMs]);

  // Puntitos debajo de la foto (no encima): morado = la foto que se ve. Siempre ocupa su espacio para que las tarjetas queden parejas.
  const dots = (
    <div aria-hidden className="flex h-5 items-center justify-center gap-1 pt-2">
      {n > 1 && images.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all duration-300 ${k === i ? "w-4 bg-doshi-600" : "w-1.5 bg-gray-300"}`} />)}
    </div>
  );

  if (n < 2) {
    const one = images[0];
    return (
      <div>
        <div className="aspect-square overflow-hidden"><ProductImage src={one?.src ?? null} alt={alt} category={category} soldOut={soldOut} className={`${one?.gif ? "!object-contain bg-white" : ""} ${className}`} /></div>
        {dots}
      </div>
    );
  }

  return (
    <div>
    <div ref={ref} className="relative aspect-square w-full overflow-hidden bg-white">
      {!ready.has(0) && <div aria-hidden className="skeleton absolute inset-0" />}
      <div className={`absolute inset-0 ${soldOut ? "opacity-60 grayscale" : ""}`}>
      {images.slice(0, loaded).map((im, k) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={im.src} src={im.src} alt={k === i ? alt : ""} aria-hidden={k !== i} loading={k === 0 ? "lazy" : "eager"}
          ref={(el) => { if (el?.complete && el.naturalWidth > 0 && !readyRef.current.has(k)) mark(k); }}
          onLoad={() => mark(k)} onError={() => mark(k)}
          className={`absolute inset-0 h-full w-full transition-[opacity,filter,transform] duration-500 ${im.gif ? "object-contain" : "object-cover"} ${k === i && ready.has(k) ? "opacity-100 blur-0" : "opacity-0 blur-md"} group-hover:scale-105`} />
      ))}
      </div>
      {soldOut && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="-rotate-6 rounded-xl bg-gray-900/80 px-4 py-2 text-sm font-black uppercase tracking-widest text-white shadow-lg">Sin stock</span>
        </div>
      )}
    </div>
    {dots}
    </div>
  );
}
