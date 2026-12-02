"use client";
import { useEffect, useRef, useState } from "react";
import { ProductImage } from "./product-image";

type Img = { id: string; src: string; gif?: boolean };
const Z = 2.5; // aumento del panel de zoom

/**
 * Galería del producto estilo Mercado Libre:
 * - Miniaturas a la izquierda (abajo en celular) y foto grande.
 * - En computador: un recuadro sigue el cursor y a la derecha aparece esa zona ampliada.
 * - Clic (o toque) en la foto: se abre completa en pantalla.
 */
export function ProductGallery({ images, alt, category, soldOut }: { images: Img[]; alt: string; category?: string | null; soldOut?: boolean }) {
  const [i, setI] = useState(0);
  const [lens, setLens] = useState<{ x: number; y: number; w: number; h: number; bx: number; by: number } | null>(null);
  const [inPlace, setInPlace] = useState<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const swiped = useRef(false);

  const n = images.length;
  const go = (d: number) => setI((v) => (v + d + n) % n);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!n) return <div className="card aspect-square overflow-hidden"><ProductImage src={null} alt={alt} category={category} soldOut={soldOut} /></div>;
  const cur = images[Math.min(i, n - 1)];

  function onMove(e: React.PointerEvent) {
    if (e.pointerType !== "mouse") return; // en celular no hay zoom al tocar
    const r = box.current!.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    if (window.matchMedia("(min-width: 1024px)").matches) {
      // Recuadro (lupa) del tamaño de lo que se ve ampliado en el panel
      const w = r.width / Z, h = r.height / Z;
      const x = Math.min(Math.max(px - w / 2, 0), r.width - w);
      const y = Math.min(Math.max(py - h / 2, 0), r.height - h);
      setLens({ x, y, w, h, bx: (x / (r.width - w)) * 100, by: (y / (r.height - h)) * 100 });
      setInPlace(null);
    } else {
      setInPlace({ x: (px / r.width) * 100, y: (py / r.height) * 100 });
      setLens(null);
    }
  }
  const leave = () => { setLens(null); setInPlace(null); };

  return (
    <>
      <div className="flex flex-col-reverse gap-3 md:flex-row">
        {n > 1 && (
          <div className="flex gap-2 overflow-x-auto md:max-h-[560px] md:w-20 md:flex-col md:overflow-y-auto md:overflow-x-visible">
            {images.map((im, k) => (
              <button key={im.id} type="button" onMouseEnter={() => setI(k)} onClick={() => setI(k)} aria-label={`Foto ${k + 1}`}
                className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white md:h-20 md:w-20 ${k === i ? "border-doshi-600" : "border-doshi-100 hover:border-doshi-300"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.src} alt="" className={`h-full w-full ${im.gif ? "object-contain" : "object-cover"}`} loading="lazy" />
              </button>
            ))}
          </div>
        )}

        <div className="relative min-w-0 flex-1">
          <div ref={box} role="button" tabIndex={0} aria-label="Ver foto completa"
            className="card relative aspect-square cursor-zoom-in overflow-hidden bg-white"
            onPointerMove={onMove} onPointerLeave={leave}
            onClick={() => { if (swiped.current) { swiped.current = false; return; } leave(); setOpen(true); }}
            onKeyDown={(e) => e.key === "Enter" && setOpen(true)}
            onTouchStart={(e) => { touchX.current = e.touches[0].clientX; swiped.current = false; }}
            onTouchEnd={(e) => { if (touchX.current == null) return; const dx = e.changedTouches[0].clientX - touchX.current; if (Math.abs(dx) > 40) { swiped.current = true; go(dx < 0 ? 1 : -1); } touchX.current = null; }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cur.src} alt={alt} draggable={false}
              className={`h-full w-full select-none ${cur.gif ? "object-contain" : "object-cover"} transition-transform duration-150 ease-out ${soldOut ? "opacity-60 grayscale" : ""}`}
              style={inPlace ? { transform: "scale(2.2)", transformOrigin: `${inPlace.x}% ${inPlace.y}%` } : undefined} />
            {lens && (
              <div className="pointer-events-none absolute border border-doshi-300 bg-doshi-900/20"
                style={{ left: lens.x, top: lens.y, width: lens.w, height: lens.h }} />
            )}
            {soldOut && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="-rotate-6 rounded-xl bg-gray-900/80 px-4 py-2 text-sm font-black uppercase tracking-widest text-white shadow-lg md:text-base">Sin stock</span>
              </div>
            )}
            {n > 1 && (
              <>
                <button type="button" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Foto anterior" className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg font-black text-doshi-800 shadow md:hidden">‹</button>
                <button type="button" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Foto siguiente" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg font-black text-doshi-800 shadow md:hidden">›</button>
                <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-bold text-white">{i + 1}/{n}</span>
              </>
            )}
          </div>

          {/* Panel de zoom: aparece a la derecha, encima de la información del producto */}
          {lens && (
            <div aria-hidden className="pointer-events-none absolute left-[calc(100%+1.5rem)] top-0 z-30 hidden aspect-square w-full overflow-hidden rounded-2xl border border-doshi-100 bg-white shadow-2xl lg:block"
              style={{ backgroundImage: `url(${cur.src})`, backgroundSize: `${Z * 100}% ${Z * 100}%`, backgroundPosition: `${lens.bx}% ${lens.by}%`, backgroundRepeat: "no-repeat" }} />
          )}
        </div>
      </div>

      {/* Foto completa en pantalla */}
      {open && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-black/95 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="flex items-center justify-between p-3 text-white">
            <span className="text-sm font-bold">{n > 1 ? `${i + 1} / ${n}` : ""}</span>
            <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full text-3xl leading-none hover:bg-white/10">×</button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16"
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => { if (touchX.current == null) return; const dx = e.changedTouches[0].clientX - touchX.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); touchX.current = null; }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cur.src} alt={alt} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full select-none rounded-lg object-contain" draggable={false} />
            {n > 1 && (
              <>
                <button type="button" aria-label="Foto anterior" onClick={(e) => { e.stopPropagation(); go(-1); }} className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-2xl font-black text-white hover:bg-white/25 sm:left-4">‹</button>
                <button type="button" aria-label="Foto siguiente" onClick={(e) => { e.stopPropagation(); go(1); }} className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-2xl font-black text-white hover:bg-white/25 sm:right-4">›</button>
              </>
            )}
          </div>
          {n > 1 && (
            <div className="flex justify-center gap-2 overflow-x-auto p-3" onClick={(e) => e.stopPropagation()}>
              {images.map((im, k) => (
                <button key={im.id} type="button" onClick={() => setI(k)} aria-label={`Ver foto ${k + 1}`}
                  className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${k === i ? "border-white" : "border-transparent opacity-60 hover:opacity-100"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
