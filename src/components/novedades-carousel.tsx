"use client";
import Link from "next/link";
import { PriceTag } from "./price-tag";
import { useCallback, useEffect, useRef, useState } from "react";
import { ProductImage } from "./product-image";
import { formatCOP } from "@/lib/utils";

type Item = { id: string; slug: string; name: string; price: number; compareAt?: number | null; image: string | null; emoji: string | null; category: string | null; kind: "NEW" | "RESTOCK" | "LOW"; low?: boolean };

/** Carrusel automático de novedades: avanza solo, se pausa al pasar el mouse o tocarlo, y se puede deslizar. */
export function NovedadesCarousel({ items }: { items: Item[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const lastPageScroll = useRef(0);

  /** Mueve el carrusel SOLO en horizontal (animación propia). En iPhone/Safari el scrollTo "smooth" de un
   *  carrusel con snap podía mover también la página hacia abajo y dejar el banner tapado por el encabezado. */
  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const n = items.length;
    const next = ((i % n) + n) % n;
    const slide = el.children[next] as HTMLElement | undefined;
    if (slide) {
      const from = el.scrollLeft, to = slide.offsetLeft - el.offsetLeft, t0 = performance.now(), dur = 450;
      el.style.scrollSnapType = "none";
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.scrollLeft = from + (to - from) * e;
        if (k < 1) requestAnimationFrame(step); else el.style.scrollSnapType = "";
      };
      requestAnimationFrame(step);
    }
    setIndex(next);
  }, [items.length]);

  // Solo avanza solo cuando el carrusel se ve en pantalla y la persona no está desplazando la página
  useEffect(() => {
    const el = track.current;
    if (!el || typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && e.intersectionRatio >= 0.5), { threshold: [0, 0.5, 1] });
    io.observe(el);
    const mark = () => { lastPageScroll.current = Date.now(); };
    window.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("touchmove", mark, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", mark); window.removeEventListener("touchmove", mark); };
  }, []);

  // Avance automático cada 4.5 s
  useEffect(() => {
    if (paused || !visible || items.length < 2) return;
    const t = setInterval(() => {
      if (Date.now() - lastPageScroll.current < 2500) return;
      const el = track.current;
      // si ya se ve el final, vuelve al inicio
      if (el && el.scrollLeft + el.clientWidth >= el.scrollWidth - 8) goTo(0);
      else goTo(index + 1);
    }, 4500);
    return () => clearInterval(t);
  }, [paused, visible, index, goTo, items.length]);

  // Sincroniza los puntos cuando el usuario desliza con el dedo
  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const children = Array.from(el.children) as HTMLElement[];
    let best = 0, bestDist = Infinity;
    children.forEach((c, i) => {
      const d = Math.abs(c.offsetLeft - el.offsetLeft - el.scrollLeft);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    setIndex(best);
  };

  if (items.length === 0) return null;

  return (
    <section
      aria-label="Novedades"
      className="mb-8"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setTimeout(() => setPaused(false), 4000)}
    >
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-doshi-950">✨ Novedades</h2>
          <p className="text-sm text-gray-500">Lo nuevo, lo que volvió y las últimas unidades</p>
        </div>
        {items.length > 1 && (
          <div className="flex gap-2">
            <button type="button" aria-label="Anterior" onClick={() => goTo(index - 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-doshi-200 bg-white text-lg font-bold text-doshi-800 hover:bg-doshi-50">‹</button>
            <button type="button" aria-label="Siguiente" onClick={() => goTo(index + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-doshi-200 bg-white text-lg font-bold text-doshi-800 hover:bg-doshi-50">›</button>
          </div>
        )}
      </div>

      <div
        ref={track}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((p) => (
          <Link
            key={p.id}
            href={`/producto/${p.slug}`}
            className="card group relative flex w-[86%] shrink-0 snap-start overflow-hidden min-[420px]:w-[78%] sm:w-[48%] lg:w-[32%]"
          >
            {/* La foto ocupa todo el alto de la tarjeta (aunque el nombre tenga 2 líneas): sin espacios vacíos */}
            <div className="relative min-h-32 w-[42%] max-w-40 shrink-0 self-stretch overflow-hidden sm:min-h-40 sm:w-40">
              {p.low && (
                <span className="absolute left-2 top-2 z-10 whitespace-nowrap rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white shadow-md sm:px-2.5 sm:py-1 sm:text-[11px]">🔥 ¡Últimas unidades!</span>
              )}
              <div className="absolute inset-0">
                <ProductImage src={p.image} alt={p.name} category={p.category} className="transition duration-300 group-hover:scale-105" />
              </div>
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-3 sm:p-4">
              {p.kind !== "LOW" && (
                <span className={`badge w-fit whitespace-nowrap ${p.kind === "NEW" ? "bg-pink-500 text-white" : "bg-emerald-500 text-white"}`}>
                  {p.kind === "NEW" ? "🆕 Nuevo" : "🔄 ¡Volvió!"}
                </span>
              )}
              {p.category && <span className="text-xs font-bold uppercase tracking-wide text-doshi-500">{p.category}</span>}
              <span className="line-clamp-2 font-bold leading-snug group-hover:text-doshi-700">{p.name}</span>
              <PriceTag price={p.price} compareAt={p.compareAt} />
            </div>
          </Link>
        ))}
      </div>

      {items.length > 1 && (
        <div className="mt-2 flex justify-center gap-1.5">
          {items.map((p, i) => (
            <button key={p.id} type="button" aria-label={`Ir a ${p.name}`} onClick={() => goTo(i)}
              className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-doshi-600" : "w-2 bg-doshi-200"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
