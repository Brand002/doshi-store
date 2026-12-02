"use client";
import { useRef, useState } from "react";
import { ProductImage } from "./product-image";

type Img = { id: string; src: string };

/**
 * Galería del producto: miniaturas a la izquierda (abajo en celular) y foto grande.
 * Al pasar el cursor por la foto grande se hace zoom justo en esa zona.
 */
export function ProductGallery({ images, alt, category, soldOut }: { images: Img[]; alt: string; category?: string | null; soldOut?: boolean }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  if (!images.length) return <div className="card aspect-square overflow-hidden"><ProductImage src={null} alt={alt} category={category} soldOut={soldOut} /></div>;
  const cur = images[Math.min(i, images.length - 1)];
  const go = (d: number) => setI((v) => (v + d + images.length) % images.length);

  function onMove(e: React.PointerEvent) {
    if (e.pointerType !== "mouse") return; // en celular no hay zoom al tocar
    const r = box.current!.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  }

  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto md:max-h-[560px] md:w-20 md:flex-col md:overflow-y-auto md:overflow-x-visible">
          {images.map((im, k) => (
            <button key={im.id} type="button" onMouseEnter={() => setI(k)} onClick={() => setI(k)} aria-label={`Foto ${k + 1}`}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white md:h-20 md:w-20 ${k === i ? "border-doshi-600" : "border-doshi-100 hover:border-doshi-300"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.src} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      <div ref={box} className="card relative aspect-square min-w-0 flex-1 cursor-zoom-in overflow-hidden bg-white"
        onPointerMove={onMove} onPointerLeave={() => setZoom(null)}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => { if (touchX.current == null) return; const dx = e.changedTouches[0].clientX - touchX.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); touchX.current = null; }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cur.src} alt={alt}
          draggable={false} className={`h-full w-full select-none object-cover transition-transform duration-150 ease-out ${soldOut ? "opacity-60 grayscale" : ""}`}
          style={zoom ? { transform: "scale(2.2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
        {soldOut && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="-rotate-6 rounded-xl bg-gray-900/80 px-4 py-2 text-sm font-black uppercase tracking-widest text-white shadow-lg md:text-base">Sin stock</span>
          </div>
        )}
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Foto anterior" className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg font-black text-doshi-800 shadow md:hidden">‹</button>
            <button type="button" onClick={() => go(1)} aria-label="Foto siguiente" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg font-black text-doshi-800 shadow md:hidden">›</button>
            <span className="absolute bottom-2 right-2 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-bold text-white">{i + 1}/{images.length}</span>
          </>
        )}
      </div>
    </div>
  );
}
