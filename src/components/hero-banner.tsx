"use client";
import { effectShadow, fontCss, type Run, type RichLines } from "@/lib/rich-text";
/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
import { useBrand, type BrandInfo } from "./brand-context";
import { BrandImage } from "./logo";
import { HERO_SIZES } from "@/lib/appearance";

/* Banner de inicio según Panel → Apariencia → Banner:
   - text: fondo morado con textos y logo (como siempre)
   - image: solo la imagen, ocupando todo el banner
   - both: la imagen de fondo con los textos (y el logo) encima
   Computador y celular pueden tener imagen, encuadre y alto distintos (en celular, si no hay imagen propia,
   se usa la de computador con el encuadre de celular). */

type Device = "desktop" | "mobile";
type Frame = { posX: number; posY: number; zoom: number };

/** Estilo para mostrar una imagen con punto central + zoom SIN usar transform: se agranda la imagen y se corre,
 *  así ningún navegador la deja salirse del recuadro (Safari/iPhone no recorta bien imágenes con transform). */
export function framedStyle(f: Frame): CSSProperties {
  const z = Math.max(100, f.zoom);
  return {
    width: `${z}%`, height: `${z}%`,
    left: `${-((z - 100) * f.posX) / 100}%`, top: `${-((z - 100) * f.posY) / 100}%`,
    objectPosition: `${f.posX}% ${f.posY}%`,
  };
}

/** Imagen posicionada (punto central + zoom), con su versión para modo oscuro si existe */
function PlacedImage({ light, dark, f, forceTheme }: { light: string; dark: string; f: Frame; forceTheme?: "light" | "dark" }) {
  const style = framedStyle(f);
  const el = (src: string) => <img src={src} alt="" aria-hidden draggable={false} className="absolute max-w-none select-none object-cover" style={style} />;
  if (forceTheme) return el(forceTheme === "dark" ? dark : light);
  if (light === dark) return el(light);
  return (<><span className="contents dark:hidden">{el(light)}</span><span className="hidden dark:contents">{el(dark)}</span></>);
}

/** Qué imagen y encuadre se usa en cada dispositivo */
export function bannerFor(b: BrandInfo, device: Device) {
  const h = b.appearance.hero;
  const pick = (k: "banner" | "bannerm") => { const i = b.images[k]; return i ? { light: i.light ?? i.dark!, dark: i.dark ?? i.light! } : null; };
  if (device === "mobile") {
    const img = pick("bannerm") ?? pick("banner");
    return img ? { ...img, f: h.m as Frame } : null;
  }
  const img = pick("banner") ?? pick("bannerm");
  return img ? { ...img, f: h as Frame } : null;
}

export function HeroBanner({ brand, forceTheme, preview }: { brand?: BrandInfo; forceTheme?: "light" | "dark"; preview?: Device }) {
  const ctx = useBrand();
  const b = brand ?? ctx;
  const { hero: h, texts: t, places } = b.appearance;
  const desk = bannerFor(b, "desktop"), mob = bannerFor(b, "mobile");
  const mode = h.mode !== "text" && (desk || mob) ? h.mode : "text"; // sin imagen subida, siempre texto
  const center = h.align === "center";
  const small = preview === "mobile";
  const mini = Boolean(preview);

  const rich = b.appearance.rich ?? {};
  const texts = (
    <div className={`relative min-w-0 ${center ? "mx-auto text-center" : ""}`}>
      {t.heroKicker && <p className={`${HERO_TEXT_CLASS.heroKicker} ${mini ? "text-[9px]" : "text-sm"}`}><RichText lines={rich.heroKicker} plain={t.heroKicker} /></p>}
      {t.heroTitle && <h1 className={`mt-1 ${HERO_TEXT_CLASS.heroTitle} ${mini ? (small ? "text-sm leading-tight" : "text-lg leading-tight") : "text-3xl md:text-5xl"}`}><RichText lines={rich.heroTitle} plain={t.heroTitle} /></h1>}
      {t.heroText && <p className={`max-w-lg whitespace-pre-line ${HERO_TEXT_CLASS.heroText} ${mini ? "mt-1 line-clamp-3 text-[10px]" : "mt-3"} ${center ? "mx-auto" : ""}`}><RichText lines={rich.heroText} plain={t.heroText} /></p>}
    </div>
  );
  const showLogo = places.hero.use !== "none" && !center && !(small && !places.hero.mobile);
  const logo = showLogo && (
    <div className={`relative shrink-0 ${mini ? "" : places.hero.mobile ? "" : "hidden md:block"} ${mini ? `origin-right ${small ? "scale-[0.35]" : "scale-[0.6]"}` : ""}`}>
      <BrandImage place="hero" brand={brand} forceTheme={forceTheme} compact={places.hero.mobile && !mini ? 28 : false} className="drop-shadow-xl" />
    </div>
  );

  if (mode === "text") {
    return (
      <section className={`overflow-hidden rounded-3xl bg-gradient-to-r from-doshi-700 via-doshi-600 to-doshi-500 text-white shadow-lg ${mini ? "p-3" : "mb-8 p-6 md:p-10"}`}>
        <div className={`flex items-center gap-4 ${center ? "justify-center" : "justify-between"}`}>{texts}{logo}</div>
      </section>
    );
  }

  // Alto: computador = px fijo; celular = proporción ancho:alto
  const D = HERO_SIZES.desktop[h.height], M = HERO_SIZES.mobile[h.m.height];
  const sizeVars = { "--dh": `${D.px}px`, "--mr": `${M.ratio}` } as CSSProperties;
  const fixed = mode === "image"; // solo imagen: alto exacto · con texto: alto mínimo (si el texto es largo, crece)
  let boxStyle: CSSProperties, boxCls: string;
  if (preview === "desktop") { boxStyle = fixed ? { height: Math.round(D.px * 0.6) } : { minHeight: Math.round(D.px * 0.6) }; boxCls = ""; }
  else if (preview === "mobile") { boxStyle = fixed ? { aspectRatio: `${M.ratio}` } : { minHeight: `${Math.round(200 / M.ratio)}px` }; boxCls = ""; }
  else {
    boxStyle = sizeVars;
    boxCls = fixed
      ? "aspect-[var(--mr)] md:aspect-auto md:h-[var(--dh)]"
      : "min-h-[calc((100vw-2rem)/var(--mr))] md:min-h-[var(--dh)]";
  }

  const layers = preview
    ? (() => { const x = preview === "mobile" ? mob : desk; return x && <PlacedImage {...x} forceTheme={forceTheme} />; })()
    : (
      <>
        {mob && <div className="absolute inset-0 overflow-hidden md:hidden"><PlacedImage {...mob} forceTheme={forceTheme} /></div>}
        {desk && <div className="absolute inset-0 hidden overflow-hidden md:block"><PlacedImage {...desk} forceTheme={forceTheme} /></div>}
      </>
    );

  return (
    <section className={`relative isolate overflow-hidden rounded-3xl bg-doshi-700 text-white shadow-lg [clip-path:inset(0_round_1.5rem)] ${mini ? "" : "mb-8"} ${boxCls}`} style={boxStyle}>
      {layers}
      {mode === "image" && !mini && t.heroTitle && <h1 className="sr-only">{t.heroTitle}</h1>}
      {mode === "both" && (
        <div className="relative flex" style={{ minHeight: "inherit" }}>
          <div className="absolute inset-0" style={{ background: center ? `rgba(20,6,45,${h.overlay / 100})` : `linear-gradient(90deg, rgba(20,6,45,${Math.min(0.95, (h.overlay / 100) * 1.6)}) 0%, rgba(20,6,45,${h.overlay / 100}) 55%, rgba(20,6,45,${(h.overlay / 100) * 0.4}) 100%)` }} />
          <div className={`relative flex w-full items-center gap-4 ${center ? "justify-center" : "justify-between"} ${mini ? "p-3" : "p-6 md:p-10"}`}>{texts}{logo}</div>
        </div>
      )}
    </section>
  );
}

/** Estilo base de cada texto del banner (el editor del admin usa el mismo para que se vea igual) */
export const HERO_TEXT_CLASS = {
  heroKicker: "font-bold uppercase tracking-widest text-doshi-200",
  heroTitle: "font-black",
  heroText: "text-doshi-100",
} as const;

/** Estilo de un trozo de texto con formato */
export function runStyle(r: Run): CSSProperties {
  return {
    color: r.c, fontFamily: fontCss(r.f), fontSize: r.s ? `${r.s}em` : undefined,
    fontWeight: r.b === true ? 800 : r.b === false ? 400 : undefined,
    fontStyle: r.i ? "italic" : undefined, textDecoration: r.u ? "underline" : undefined,
    lineHeight: r.s && r.s > 1.2 ? 1.1 : undefined,
    textShadow: effectShadow(r),
  };
}

/** Texto del banner: con formato si lo tiene; si no, el texto simple */
export function RichText({ lines, plain }: { lines?: RichLines | null; plain: string }) {
  if (!lines?.length) return <>{plain}</>;
  return (
    <>
      {lines.map((l, i) => (
        <span key={i}>
          {i > 0 && <br />}
          {l.map((r, j) => (Object.keys(r).length === 1 ? <span key={j}>{r.t}</span> : <span key={j} style={runStyle(r)}>{r.t}</span>))}
        </span>
      ))}
    </>
  );
}
