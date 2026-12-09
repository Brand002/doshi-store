"use client";
/* eslint-disable @next/next/no-img-element */
import { useBrand } from "./brand-context";

// Ícono de la tienda: el logo que subió el admin (Panel → Logo de la tienda) o, si no hay, la mascota Doshi.
// Si hay logo para modo oscuro, el navegador muestra uno u otro según el modo (clase "dark" en <html>).
export function DoshiMark({ className = "h-9 w-9" }: { className?: string }) {
  const { src, srcDark } = useBrand();
  if (!src && !srcDark) return <DefaultMark className={className} />;
  const light = src ? <img src={src} alt="" aria-hidden className={`${className} object-contain`} /> : <DefaultMark className={className} />;
  if (!srcDark || srcDark === src) return light;
  return (
    // Cada versión va dentro de su envoltura (display: contents / none): así ninguna clase del ícono
    // (ej. "md:block" en la portada) puede hacer que se vean las dos a la vez.
    <>
      <span className="contents dark:hidden">{light}</span>
      <span className="hidden dark:contents"><img src={srcDark} alt="" aria-hidden className={`${className} object-contain`} /></span>
    </>
  );
}

function DefaultMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M14 22 L18 8 L27 17 Q32 15 37 17 L46 8 L50 22 Q58 32 54 44 Q48 58 32 58 Q16 58 10 44 Q6 32 14 22Z" fill="#8540f5" />
      <path d="M18 12 L20.5 19 L24 16Z M46 12 L43.5 19 L40 16Z" fill="#d9c6ff" />
      <ellipse cx="24" cy="36" rx="3.6" ry="4.4" fill="#240a4d" />
      <ellipse cx="40" cy="36" rx="3.6" ry="4.4" fill="#240a4d" />
      <circle cx="25.2" cy="34.4" r="1.3" fill="#fff" />
      <circle cx="41.2" cy="34.4" r="1.3" fill="#fff" />
      <ellipse cx="18" cy="44" rx="3.5" ry="2" fill="#f9a8d4" opacity=".8" />
      <ellipse cx="46" cy="44" rx="3.5" ry="2" fill="#f9a8d4" opacity=".8" />
      <path d="M29 43 Q32 46 35 43" stroke="#240a4d" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  const { src, srcDark, mode } = useBrand();
  // Logo completo (imagen horizontal con el nombre incluido): se muestra solo, sin el texto
  if ((src || srcDark) && mode === "full") {
    const cls = `${compact ? "h-8 min-[380px]:h-9" : "h-9"} w-auto max-w-[170px] object-contain object-left`;
    const l = src ?? srcDark!, d = srcDark ?? src!;
    if (l === d) return <img src={l} alt="Doshi Store" className={cls} />;
    return (
      <>
        <span className="contents dark:hidden"><img src={l} alt="Doshi Store" className={cls} /></span>
        <span className="hidden dark:contents"><img src={d} alt="Doshi Store" className={cls} /></span>
      </>
    );
  }
  return (
    <span className="flex items-center gap-2">
      <DoshiMark className={compact ? "h-8 w-8 shrink-0 min-[380px]:h-9 min-[380px]:w-9" : "h-9 w-9"} />
      <span className={`font-black tracking-tight text-doshi-900 ${compact ? "text-lg min-[380px]:text-xl" : "text-xl"}`}>Doshi<span className="text-doshi-500">Store</span></span>
    </span>
  );
}
