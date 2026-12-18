"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Imagen que al tocarla se abre en grande en un cuadro emergente (sin salir de la página). Se cierra con ✕, tocando afuera o con Esc. */
export function ZoomImg({ src, alt, className, onLoad, onError, download }: {
  src: string; alt: string; className?: string; download?: string;
  onLoad?: React.ReactEventHandler<HTMLImageElement>; onError?: React.ReactEventHandler<HTMLImageElement>;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mt-1 block cursor-zoom-in" aria-label={`Ver ${alt} en grande`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} onLoad={onLoad} onError={onError} className={className} />
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div role="dialog" aria-modal="true" aria-label={alt} onClick={() => setOpen(false)}
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] max-w-full rounded-2xl bg-white object-contain shadow-2xl" />
          <div className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex gap-2">
            {download && <a href={download} onClick={(e) => e.stopPropagation()} className="grid h-11 place-items-center rounded-full bg-white/90 px-4 text-sm font-bold text-gray-900 shadow hover:bg-white">⬇️ Descargar</a>}
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="grid h-11 w-11 place-items-center rounded-full bg-white/90 text-xl font-black text-gray-900 shadow hover:bg-white">✕</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
