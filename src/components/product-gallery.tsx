"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ProductImage } from "./product-image";
import { SmoothImg } from "./loading/smooth-img";

type Img = { id: string; src: string; gif?: boolean };
const Z = 2.5; // aumento del panel de zoom (computador)
const MAX_ZOOM = 4; // zoom máximo en pantalla completa

/**
 * Galería del producto:
 * - Las fotos se deslizan con el dedo como en la galería del teléfono (siguen el dedo, frenan suave y se acomodan).
 * - En computador: recuadro que sigue el cursor y a la derecha la zona ampliada (estilo Mercado Libre).
 * - Clic o toque: pantalla completa, donde también se desliza y se hace zoom (doble toque o pellizco).
 */
export function ProductGallery({ images, alt, category, soldOut }: { images: Img[]; alt: string; category?: string | null; soldOut?: boolean }) {
  const [i, setI] = useState(0);
  const [lens, setLens] = useState<{ x: number; y: number; w: number; h: number; bx: number; by: number } | null>(null);
  const [inPlace, setInPlace] = useState<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const n = images.length;

  /** Desliza el carrusel hasta la foto k (con animación nativa del navegador) */
  const goTo = useCallback((k: number, smooth = true) => {
    const t = track.current;
    if (!t || !n) return;
    const idx = ((k % n) + n) % n;
    t.scrollTo({ left: idx * t.clientWidth, behavior: smooth ? "smooth" : "auto" });
  }, [n]);

  const onScroll = () => {
    const t = track.current;
    if (!t) return;
    const idx = Math.round(t.scrollLeft / t.clientWidth);
    if (idx !== i) { setI(idx); setLens(null); setInPlace(null); }
  };

  // Si cambia el tamaño de la pantalla, se mantiene la misma foto
  useEffect(() => {
    const r = () => goTo(i, false);
    window.addEventListener("resize", r);
    return () => window.removeEventListener("resize", r);
  }, [goTo, i]);

  if (!n) return <div className="card aspect-square overflow-hidden"><ProductImage src={null} alt={alt} category={category} soldOut={soldOut} /></div>;
  const cur = images[Math.min(i, n - 1)];

  function onMove(e: React.PointerEvent) {
    if (e.pointerType !== "mouse") return; // en celular el dedo desliza, no hace zoom
    const r = box.current!.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    if (window.matchMedia("(min-width: 1024px)").matches) {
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
          <div className="no-scrollbar flex gap-2 overflow-x-auto md:max-h-[560px] md:w-20 md:flex-col md:overflow-y-auto md:overflow-x-visible">
            {images.map((im, k) => (
              <button key={im.id} type="button" onMouseEnter={() => goTo(k)} onClick={() => goTo(k)} aria-label={`Foto ${k + 1}`}
                className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition md:h-20 md:w-20 ${k === i ? "border-doshi-600" : "border-doshi-100 opacity-80 hover:border-doshi-300 hover:opacity-100"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.src} alt="" className={`h-full w-full ${im.gif ? "object-contain" : "object-cover"}`} loading="lazy" />
              </button>
            ))}
          </div>
        )}

        <div className="relative min-w-0 flex-1">
          <div ref={box} className="card relative aspect-square overflow-hidden bg-white" onPointerMove={onMove} onPointerLeave={leave}>
            {/* Carrusel: desplazamiento nativo con "imán" en cada foto (se siente como el teléfono) */}
            <div ref={track} onScroll={onScroll} aria-roledescription="carrusel"
              className="no-scrollbar flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth">
              {images.map((im, k) => (
                <button key={im.id} type="button" aria-label={`Ver foto ${k + 1} completa`} onClick={() => { leave(); setOpen(true); }}
                  className="relative h-full w-full shrink-0 snap-center snap-always cursor-zoom-in overflow-hidden">
                  <SmoothImg src={im.src} alt={k === i ? alt : ""} draggable={false} loading={k === 0 ? "eager" : "lazy"}
                    wrapClassName={`h-full w-full ${soldOut ? "opacity-60 grayscale" : ""}`}
                    className={`select-none ${im.gif ? "object-contain" : "object-cover"}`}
                    style={k === i && inPlace ? { transform: "scale(2.2)", transformOrigin: `${inPlace.x}% ${inPlace.y}%`, transitionDuration: "150ms" } : undefined} />
                </button>
              ))}
            </div>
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
                <button type="button" onClick={() => goTo(i - 1)} aria-label="Foto anterior" className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg font-black text-doshi-800 shadow md:hidden">‹</button>
                <button type="button" onClick={() => goTo(i + 1)} aria-label="Foto siguiente" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg font-black text-doshi-800 shadow md:hidden">›</button>
                <div className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1 md:hidden">
                  {images.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all duration-300 ${k === i ? "w-4 bg-doshi-600" : "w-1.5 bg-black/25"}`} />)}
                </div>
                <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-bold text-white">{i + 1}/{n}</span>
              </>
            )}
          </div>

          {lens && (
            <div aria-hidden className="pointer-events-none absolute left-[calc(100%+1.5rem)] top-0 z-30 hidden aspect-square w-full overflow-hidden rounded-2xl border border-doshi-100 bg-white shadow-2xl lg:block"
              style={{ backgroundImage: `url(${cur.src})`, backgroundSize: `${Z * 100}% ${Z * 100}%`, backgroundPosition: `${lens.bx}% ${lens.by}%`, backgroundRepeat: "no-repeat" }} />
          )}
        </div>
      </div>

      {open && <Lightbox images={images} alt={alt} start={i} onClose={(k) => { setOpen(false); goTo(k, false); }} />}
    </>
  );
}

/* ───────── Pantalla completa ───────── */

type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

function Lightbox({ images, alt, start, onClose }: { images: Img[]; alt: string; start: number; onClose: (k: number) => void }) {
  const n = images.length;
  const [i, setI] = useState(start);
  const [z, setZ] = useState({ s: 1, x: 0, y: 0 }); // zoom de la foto actual
  const [anim, setAnim] = useState(true);
  const track = useRef<HTMLDivElement>(null);
  const ptrs = useRef(new Map<number, Pt>());
  const gesture = useRef<{ d0: number; s0: number; pan0: Pt; p0: Pt; x0: number; y0: number } | null>(null);
  const lastTap = useRef<{ t: number; p: Pt } | null>(null);
  const zoomed = z.s > 1.01;

  const goTo = useCallback((k: number, smooth = true) => {
    const t = track.current;
    if (!t) return;
    const idx = Math.max(0, Math.min(n - 1, k));
    t.scrollTo({ left: idx * t.clientWidth, behavior: smooth ? "smooth" : "auto" });
  }, [n]);

  // Abre directamente en la foto que se estaba viendo
  useLayoutEffect(() => {
    const t = track.current;
    if (t) t.scrollLeft = start * t.clientWidth;
  }, [start]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(i);
      if (e.key === "ArrowRight" && !zoomed) goTo(i + 1);
      if (e.key === "ArrowLeft" && !zoomed) goTo(i - 1);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [i, zoomed, goTo, onClose]);

  const onScroll = () => {
    const t = track.current;
    if (!t) return;
    const idx = Math.round(t.scrollLeft / t.clientWidth);
    if (idx !== i) { setI(idx); setZ({ s: 1, x: 0, y: 0 }); }
  };

  /** Limita el desplazamiento para que la foto ampliada no se salga de la pantalla */
  function clamp(s: number, x: number, y: number, el: HTMLElement) {
    const r = el.getBoundingClientRect();
    const mx = (r.width * (s - 1)) / 2, my = (r.height * (s - 1)) / 2;
    return { s, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  }

  /** Zoom hacia un punto de la pantalla (doble toque / doble clic) */
  function zoomAt(p: Pt, el: HTMLElement) {
    setAnim(true);
    if (zoomed) { setZ({ s: 1, x: 0, y: 0 }); return; }
    const r = el.getBoundingClientRect();
    const s = 2.5;
    const cx = p.x - (r.left + r.width / 2), cy = p.y - (r.top + r.height / 2);
    setZ(clamp(s, -cx * (s - 1), -cy * (s - 1), el));
  }

  function down(e: React.PointerEvent<HTMLDivElement>) {
    const p = { x: e.clientX, y: e.clientY };
    ptrs.current.set(e.pointerId, p);
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      gesture.current = { d0: dist(a, b), s0: z.s, pan0: { x: z.x, y: z.y }, p0: p, x0: z.x, y0: z.y };
    } else if (zoomed) {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      gesture.current = { d0: 0, s0: z.s, pan0: { x: z.x, y: z.y }, p0: p, x0: z.x, y0: z.y };
    }
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (!ptrs.current.has(e.pointerId)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    setAnim(false);
    const el = e.currentTarget;
    if (ptrs.current.size === 2 && g.d0) {
      const [a, b] = [...ptrs.current.values()];
      const s = Math.max(1, Math.min(MAX_ZOOM, (g.s0 * dist(a, b)) / g.d0));
      setZ(clamp(s, g.pan0.x * (s / g.s0), g.pan0.y * (s / g.s0), el));
    } else if (zoomed) {
      setZ((cur) => clamp(cur.s, g.x0 + e.clientX - g.p0.x, g.y0 + e.clientY - g.p0.y, el));
    }
  }
  function up(e: React.PointerEvent<HTMLDivElement>) {
    const p = { x: e.clientX, y: e.clientY };
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size < 2) gesture.current = null;
    setAnim(true);
    if (z.s < 1.05) setZ({ s: 1, x: 0, y: 0 });
    // Doble toque (o doble clic) = acercar / alejar
    const now = Date.now();
    if (lastTap.current && now - lastTap.current.t < 300 && dist(lastTap.current.p, p) < 30) {
      zoomAt(p, e.currentTarget);
      lastTap.current = null;
    } else lastTap.current = { t: now, p };
  }

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Fotos del producto">
      <div className="flex items-center justify-between p-3 text-white">
        <span className="text-sm font-bold">{n > 1 ? `${i + 1} / ${n}` : ""}</span>
        <span className="hidden text-xs text-white/60 sm:inline">Doble clic para acercar · flechas para cambiar</span>
        <button type="button" aria-label="Cerrar" onClick={() => onClose(i)} className="grid h-10 w-10 place-items-center rounded-full text-3xl leading-none hover:bg-white/10">×</button>
      </div>

      <div className="relative min-h-0 flex-1">
        <div ref={track} onScroll={onScroll}
          className={`no-scrollbar flex h-full w-full snap-x snap-mandatory overscroll-x-contain ${zoomed ? "overflow-hidden" : "overflow-x-auto"}`}>
          {images.map((im, k) => (
            <div key={im.id} className="flex h-full w-full shrink-0 snap-center snap-always items-center justify-center overflow-hidden px-2 sm:px-16"
              onClick={(e) => { if (e.target === e.currentTarget && !zoomed) onClose(i); }}>
              <div className="flex h-full w-full items-center justify-center"
                style={{ touchAction: k === i && zoomed ? "none" : "pan-x" }}
                onPointerDown={k === i ? down : undefined} onPointerMove={k === i ? move : undefined}
                onPointerUp={k === i ? up : undefined} onPointerCancel={(e) => { ptrs.current.delete(e.pointerId); gesture.current = null; }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.src} alt={k === i ? alt : ""} draggable={false} loading={Math.abs(k - start) <= 1 ? "eager" : "lazy"}
                  className={`max-h-full max-w-full select-none rounded-lg object-contain ${k === i && zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
                  style={k === i ? { transform: `translate3d(${z.x}px, ${z.y}px, 0) scale(${z.s})`, transition: anim ? "transform 280ms cubic-bezier(.2,.8,.2,1)" : "none" } : undefined} />
              </div>
            </div>
          ))}
        </div>
        {n > 1 && !zoomed && (
          <>
            {i > 0 && <button type="button" aria-label="Foto anterior" onClick={() => goTo(i - 1)} className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-2xl font-black text-white hover:bg-white/25 sm:left-4 sm:grid">‹</button>}
            {i < n - 1 && <button type="button" aria-label="Foto siguiente" onClick={() => goTo(i + 1)} className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-2xl font-black text-white hover:bg-white/25 sm:right-4 sm:grid">›</button>}
          </>
        )}
      </div>

      {n > 1 && (
        <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto p-3">
          {images.map((im, k) => (
            <button key={im.id} type="button" onClick={() => { setZ({ s: 1, x: 0, y: 0 }); goTo(k); }} aria-label={`Ver foto ${k + 1}`}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition ${k === i ? "border-white" : "border-transparent opacity-50 hover:opacity-100"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.src} alt="" className={`h-full w-full ${im.gif ? "object-contain" : "object-cover"}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
