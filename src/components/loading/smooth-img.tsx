"use client";
import { useCallback, useState } from "react";

/** Foto que aparece suave: brillo mientras baja, luego pasa de borrosa a nítida */
export function SmoothImg({ src, alt, className = "", wrapClassName = "h-full w-full", style, loading = "lazy", draggable }: {
  src: string; alt: string; className?: string; wrapClassName?: string; style?: React.CSSProperties; loading?: "lazy" | "eager"; draggable?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  // Si la foto ya estaba en caché antes de que la página "despertara", se marca como cargada de una vez
  const ref = useCallback((el: HTMLImageElement | null) => { if (el?.complete && el.naturalWidth > 0) setLoaded(true); }, []);
  return (
    <span className={`relative block overflow-hidden ${wrapClassName}`}>
      {!loaded && <span aria-hidden className="skeleton absolute inset-0" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} src={src} alt={alt} loading={loading} draggable={draggable}
        onLoad={() => setLoaded(true)} onError={() => setLoaded(true)}
        className={`relative h-full w-full transition-[opacity,filter,transform] duration-500 ease-out ${loaded ? "opacity-100 blur-0" : "opacity-0 blur-md"} ${className}`}
        style={style} />
    </span>
  );
}
