"use client";
/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
import { useBrand, type BrandInfo } from "./brand-context";
import { PLACES, resolveImage, type Place } from "@/lib/appearance";

/* Logos de la tienda según Panel → Apariencia: cada lugar usa el logo principal, el ícono, la mascota
   original o nada, con su tamaño. Si hay versión para modo oscuro, el navegador muestra la que toca. */

// Mascota Doshi original (blob/gato morado)
export function DoshiMark({ className = "h-9 w-9", style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 64 64" className={className} style={style} aria-hidden>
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

/**
 * Imagen de la marca para un lugar.
 * - Lugares en px: alto = tamaño elegido (el ancho se ajusta a la imagen).
 * - Lugares en % (chat, productos sin foto): ocupa ese % de la caja que lo contiene.
 * `compact` lo reduce en pantallas muy angostas. `brand` permite dibujar con datos que aún no se guardan (vista previa).
 * `forceTheme` muestra una sola versión (vista previa del panel).
 */
export function BrandImage({ place, className = "", compact = false, brand, forceTheme }: { place: Place; className?: string; compact?: boolean | number; brand?: BrandInfo; forceTheme?: "light" | "dark" }) {
  const ctx = useBrand();
  const { images, appearance } = brand ?? ctx;
  const cfg = appearance.places[place];
  const unit = PLACES.find((p) => p.id === place)?.unit;
  const r = resolveImage(place, cfg.use, images);
  if (r === "none") return null;

  const pct = unit === "%";
  const h = typeof compact === "number" ? `min(${cfg.size}px, ${compact}vw)` : compact ? `clamp(24px, 11vw, ${cfg.size}px)` : `${cfg.size}px`;
  const boxStyle: CSSProperties = pct ? { width: `${cfg.size}%`, height: `${cfg.size}%` } : { height: h, width: h };
  const imgStyle: CSSProperties = pct ? { width: `${cfg.size}%`, height: `${cfg.size}%` } : { height: h, width: "auto", maxWidth: `min(100%, calc(${h} * 4.5))` };

  if (r === "default") return <DoshiMark className={`shrink-0 ${className}`} style={boxStyle} />;
  // En px la imagen puede encogerse a lo ancho (sin deformarse) si no cabe, por ejemplo en el encabezado del celular
  const img = (src: string) => <img src={src} alt="" aria-hidden className={`${pct ? "" : "min-w-0"} object-contain object-left ${className}`} style={imgStyle} />;
  if (forceTheme) return img((forceTheme === "dark" ? r.dark : r.light)!);
  if (r.light === r.dark) return img(r.light!);
  // Cada versión dentro de su envoltura: ninguna clase de la imagen (ej. "md:block") puede mostrar las dos a la vez
  return (
    <>
      <span className="contents dark:hidden">{img(r.light!)}</span>
      <span className="hidden dark:contents">{img(r.dark!)}</span>
    </>
  );
}

/** Nombre de la tienda en dos partes: "Doshi" + "Store" (la segunda en color) */
export function Wordmark({ size = 20, brand, dark, className = "" }: { size?: number; brand?: BrandInfo; dark?: boolean; className?: string }) {
  const ctx = useBrand();
  const t = (brand ?? ctx).appearance.texts;
  return (
    <span className={`min-w-0 truncate whitespace-nowrap font-black tracking-tight ${dark === undefined ? "text-doshi-900" : ""} ${className}`} style={{ fontSize: size, ...(dark === undefined ? {} : { color: dark ? "#ede4ff" : "#3b0f80" }) }}>
      {t.nameA}<span className={dark === undefined ? "text-doshi-500" : ""} style={dark === undefined ? undefined : { color: "#a275ff" }}>{t.nameB}</span>
    </span>
  );
}

/** Logo del chat dentro de su marco (círculo, redondeado o sin marco) del color elegido.
 *  `box` = tamaño del espacio en px; el % de "Tamaño" es cuánto ocupa la imagen (el resto es el grosor del marco). */
export function ChatMark({ box, brand, forceTheme }: { box: number; brand?: BrandInfo; forceTheme?: "light" | "dark" }) {
  const ctx = useBrand();
  const cfg = (brand ?? ctx).appearance.places.chat;
  const frame = cfg.frame ?? "circle";
  const style: CSSProperties = { width: box, height: box, ...(frame === "none" ? {} : { background: cfg.frameColor || "#ffffff" }) };
  const shape = frame === "circle" ? "rounded-full" : frame === "rounded" ? "rounded-xl" : "";
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden ${shape}`} style={style}>
      <BrandImage place="chat" brand={brand} forceTheme={forceTheme} />
    </span>
  );
}

/** Logo del encabezado, del panel o del pie: imagen + nombre (si está activado) */
export function Logo({ place = "header", compact = false, brand, forceTheme }: { place?: "header" | "footer" | "admin"; compact?: boolean; brand?: BrandInfo; forceTheme?: "light" | "dark" }) {
  const ctx = useBrand();
  const b = brand ?? ctx;
  const cfg = b.appearance.places[place];
  const showName = cfg.showName !== false || cfg.use === "none";
  const text = Math.max(place === "header" ? 17 : 15, Math.min(place === "admin" ? 22 : 30, Math.round(cfg.size * 0.55)));
  return (
    <span className="flex min-w-0 items-center gap-2">
      <BrandImage place={place} compact={compact} brand={brand} forceTheme={forceTheme} />
      {showName && (
        <Wordmark size={compact ? Math.min(text, 20) : text} brand={brand} dark={forceTheme ? forceTheme === "dark" : undefined}
          // En celular, con una imagen subida, el nombre se oculta para que el logo se vea completo (suele traer el nombre)
          className={compact && typeof resolveImage(place, cfg.use, b.images) === "object" ? "max-sm:hidden" : ""} />
      )}
    </span>
  );
}
