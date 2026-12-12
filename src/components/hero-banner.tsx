"use client";
/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
import { useBrand, type BrandInfo } from "./brand-context";
import { BrandImage } from "./logo";

/* Banner de inicio según Panel → Apariencia → Banner:
   - text: fondo morado con textos y logo (como siempre)
   - image: solo la imagen, ocupando todo el banner
   - both: la imagen de fondo con los textos (y el logo) encima */

const HEIGHT = { sm: 180, md: 260, lg: 360 } as const;

/** Imagen de fondo posicionada (punto central + zoom), con su versión para modo oscuro si existe */
function BannerImage({ brand, forceTheme }: { brand: BrandInfo; forceTheme?: "light" | "dark" }) {
  const h = brand.appearance.hero;
  const img = brand.images.banner;
  if (!img) return null;
  const light = img.light ?? img.dark!, dark = img.dark ?? img.light!;
  const style: CSSProperties = {
    objectPosition: `${h.posX}% ${h.posY}%`,
    transform: `scale(${h.zoom / 100})`,
    transformOrigin: `${h.posX}% ${h.posY}%`,
  };
  const el = (src: string) => <img src={src} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full select-none object-cover" style={style} />;
  if (forceTheme) return el(forceTheme === "dark" ? dark : light);
  if (light === dark) return el(light);
  return (<><span className="contents dark:hidden">{el(light)}</span><span className="hidden dark:contents">{el(dark)}</span></>);
}

export function HeroBanner({ brand, forceTheme, preview = false }: { brand?: BrandInfo; forceTheme?: "light" | "dark"; preview?: boolean }) {
  const ctx = useBrand();
  const b = brand ?? ctx;
  const { hero: h, texts: t, places } = b.appearance;
  const hasImg = Boolean(b.images.banner);
  const mode = h.mode !== "text" && hasImg ? h.mode : "text"; // sin imagen subida, siempre texto
  const center = h.align === "center";

  const texts = (
    <div className={`relative min-w-0 ${center ? "mx-auto text-center" : ""}`}>
      {t.heroKicker && <p className={`${preview ? "text-[10px]" : "text-sm"} font-bold uppercase tracking-widest text-doshi-200`}>{t.heroKicker}</p>}
      {t.heroTitle && <h1 className={`mt-1 font-black ${preview ? "text-lg leading-tight" : "text-3xl md:text-5xl"}`}>{t.heroTitle}</h1>}
      {t.heroText && <p className={`max-w-lg whitespace-pre-line text-doshi-100 ${preview ? "mt-1 line-clamp-3 text-[11px]" : "mt-3"} ${center ? "mx-auto" : ""}`}>{t.heroText}</p>}
    </div>
  );
  const logo = places.hero.use !== "none" && !center && (
    <div className={`relative shrink-0 ${places.hero.mobile ? "" : "hidden md:block"} ${preview ? "origin-right scale-[0.6]" : ""}`}>
      <BrandImage place="hero" brand={brand} forceTheme={forceTheme} compact={places.hero.mobile ? 28 : false} className="drop-shadow-xl" />
    </div>
  );

  if (mode === "text") {
    return (
      <section className={`overflow-hidden rounded-3xl bg-gradient-to-r from-doshi-700 via-doshi-600 to-doshi-500 text-white shadow-lg ${preview ? "p-4" : "mb-8 p-6 md:p-10"}`}>
        <div className={`flex items-center gap-6 ${center ? "justify-center" : "justify-between"}`}>{texts}{logo}</div>
      </section>
    );
  }

  const height = preview ? Math.round(HEIGHT[h.height] * 0.6) : HEIGHT[h.height];
  return (
    <section className={`relative overflow-hidden rounded-3xl bg-doshi-700 text-white shadow-lg ${preview ? "" : "mb-8"}`}
      // Solo imagen: alto fijo. Con texto: alto mínimo (si el texto es largo en celular, el banner crece en vez de cortarlo)
      style={mode === "image" ? { height: preview ? height : `clamp(150px, 48vw, ${height}px)` } : { minHeight: preview ? height : `clamp(150px, 48vw, ${height}px)` }}>
      <BannerImage brand={b} forceTheme={forceTheme} />
      {mode === "image" && !preview && t.heroTitle && <h1 className="sr-only">{t.heroTitle}</h1>}
      {mode === "both" && (
        <div className="relative flex" style={{ minHeight: "inherit" }}>
          <div className="absolute inset-0" style={{ background: center ? `rgba(20,6,45,${h.overlay / 100})` : `linear-gradient(90deg, rgba(20,6,45,${Math.min(0.95, (h.overlay / 100) * 1.6)}) 0%, rgba(20,6,45,${h.overlay / 100}) 55%, rgba(20,6,45,${(h.overlay / 100) * 0.4}) 100%)` }} />
          <div className={`relative flex w-full items-center gap-6 ${center ? "justify-center" : "justify-between"} ${preview ? "p-4" : "p-6 md:p-10"}`}>{texts}{logo}</div>
        </div>
      )}
    </section>
  );
}
