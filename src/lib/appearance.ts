import { RICH_FIELDS, sanitizeRich, type RichField, type RichLines } from "./rich-text";
// Apariencia de la tienda (compartido entre el servidor y el navegador): qué imagen sale en cada lugar,
// de qué tamaño, y los textos principales. Lo edita el admin en Panel → Apariencia de la tienda.

export type Slot = "main" | "icon"; // logo principal · ícono / mascota (compartidos)
export type Place = "header" | "admin" | "hero" | "footer" | "chat" | "pages" | "placeholder" | "pdf" | "favicon";
// Cualquier imagen subida ("main", "icon" o la de un lugar, ej. "p:chat"), la mascota original o nada.
// ("custom" es del formato anterior = la imagen del propio lugar)
export type Use = Slot | `p:${Place}` | "custom" | "default" | "none";
export type Frame = "circle" | "rounded" | "none";
export type PlaceCfg = {
  use: Use; size: number; showName?: boolean; mobile?: boolean;
  frame?: Frame; frameColor?: string; // chat: forma y color del fondo detrás del logo
  box?: boolean; // panel: recuadro blanco detrás del logo
};
/** Clave de imagen: "main", "icon", la imagen propia de un lugar ("p:chat") o la imagen del banner de inicio */
export type ImgKey = Slot | `p:${Place}` | "banner" | "bannerm"; // bannerm = banner para celular

/** Banner de inicio (portada) */
export type HeroMode = "text" | "image" | "both"; // texto y logo · solo imagen · imagen con texto encima
export type HeroSize = "sm" | "md" | "lg";
export type HeroCfg = {
  mode: HeroMode;
  posX: number; posY: number; // computador: punto de la imagen que queda al centro (0–100 %)
  zoom: number; // 100–250 %
  height: HeroSize;
  m: { posX: number; posY: number; zoom: number; height: HeroSize }; // celular (misma idea, su propio alto)
  overlay: number; // 0–80 %: oscurece la imagen para que el texto se lea
  align: "left" | "center";
};

/** Medidas del banner. Computador: alto fijo (ancho máximo 1248 px). Celular: proporción ancho:alto.
 *  "rec" = tamaño de imagen recomendado (el doble de lo que se ve, para pantallas nítidas). */
export const HERO_SIZES = {
  desktop: {
    sm: { px: 180, ratio: 1248 / 180, rec: "2500 × 360 px", label: "Bajo" },
    md: { px: 260, ratio: 1248 / 260, rec: "2500 × 520 px", label: "Medio" },
    lg: { px: 360, ratio: 1248 / 360, rec: "2500 × 720 px", label: "Alto" },
  },
  mobile: {
    sm: { ratio: 2, rec: "1080 × 540 px", label: "Bajo" },
    md: { ratio: 4 / 3, rec: "1080 × 810 px", label: "Medio" },
    lg: { ratio: 1, rec: "1080 × 1080 px", label: "Alto" },
  },
} as const;
export const placeKey = (p: Place): `p:${Place}` => `p:${p}`;

export type Texts = {
  nameA: string; nameB: string; // "Doshi" + "Store" (la segunda parte va en color)
  heroKicker: string; heroTitle: string; heroText: string;
  footerText: string;
  chatName: string; // nombre del asistente en el chat
};

/** Textos del banner con formato (color, tipografía, tamaño…); si falta, se usa el texto simple */
export type RichTexts = Partial<Record<RichField, RichLines | null>>;
export type Appearance = { places: Record<Place, PlaceCfg>; texts: Texts; hero: HeroCfg; rich?: RichTexts };

/** Lugares, en el orden del panel, con su rango de tamaño */
export const PLACES: { id: Place; title: string; where: string; unit: "px" | "%" | "mm" | null; min: number; max: number; name?: boolean; none?: boolean; mobile?: boolean; frame?: boolean; box?: boolean }[] = [
  { id: "header", title: "Encabezado de la tienda", where: "Arriba en todas las páginas de la tienda", unit: "px", min: 24, max: 72, name: true },
  { id: "admin", title: "Panel del administrador", where: "Arriba del menú del panel (y en la app Doshi Admin)", unit: "px", min: 20, max: 64, name: true, box: true },
  { id: "hero", title: "Portada", where: "El banner morado del inicio", unit: "px", min: 64, max: 280, none: true, mobile: true },
  { id: "footer", title: "Pie de página", where: "Abajo en todas las páginas", unit: "px", min: 20, max: 96, name: true, none: true },
  { id: "chat", title: "Chat", where: "Botón “¿Te ayudo?” y encabezado del chat", unit: "%", min: 40, max: 100, frame: true },
  { id: "pages", title: "Páginas", where: "Ingresar, recuperar contraseña, carrito vacío, ayuda, página no encontrada", unit: "px", min: 32, max: 160, none: true },
  { id: "placeholder", title: "Productos sin foto", where: "Imagen de relleno cuando un producto no tiene foto", unit: "%", min: 20, max: 90, none: true },
  { id: "pdf", title: "Comprobante PDF", where: "Arriba del comprobante de compra (solo PNG o JPG)", unit: "mm", min: 12, max: 40 },
  { id: "favicon", title: "Pestaña del navegador", where: "Ícono pequeño junto al título de la pestaña", unit: null, min: 0, max: 0 },
];

export const DEFAULT_APPEARANCE: Appearance = {
  places: {
    header: { use: "icon", size: 36, showName: true },
    admin: { use: "icon", size: 34, showName: true, box: true },
    hero: { use: "icon", size: 144, mobile: false },
    footer: { use: "icon", size: 32, showName: true },
    chat: { use: "icon", size: 80, frame: "circle", frameColor: "#ffffff" },
    pages: { use: "icon", size: 64 },
    placeholder: { use: "icon", size: 50 },
    pdf: { use: "icon", size: 21 },
    favicon: { use: "icon", size: 0 },
  },
  hero: { mode: "text", posX: 50, posY: 50, zoom: 100, height: "md", m: { posX: 50, posY: 50, zoom: 100, height: "md" }, overlay: 35, align: "left" },
  texts: {
    nameA: "Doshi", nameB: "Store",
    heroKicker: "Tienda oficial", heroTitle: "El mundo de Doshi 💜",
    heroText: "Mugs, camisetas, pines, stickers y más. Paga por transferencia Bre-B y recíbelo en tu casa.",
    footerText: "Mugs, camisetas, pines, stickers y más del mundo Doshi.",
    chatName: "Doshi",
  },
};

/** Nombre de cada imagen para mostrar en el panel */
export function imageLabel(k: ImgKey) {
  if (k === "main") return "Logo principal";
  if (k === "icon") return "Ícono / mascota";
  if (k === "banner") return "Banner (computador)";
  if (k === "bannerm") return "Banner (celular)";
  return `Imagen de ${PLACES.find((p) => `p:${p.id}` === k)?.title.toLowerCase() ?? k}`;
}

/** Une lo guardado con los valores por defecto y limita los tamaños */
export function normalizeAppearance(v: Partial<Appearance> | null | undefined): Appearance {
  const places = { ...DEFAULT_APPEARANCE.places };
  for (const p of PLACES) {
    const got = (v?.places as Partial<Record<Place, Partial<PlaceCfg>>> | undefined)?.[p.id] ?? {};
    const d = DEFAULT_APPEARANCE.places[p.id];
    const okUse: string[] = ["main", "icon", "default", ...PLACES.map((x) => `p:${x.id}`), ...(p.none ? ["none"] : [])];
    const raw = got.use === "custom" ? `p:${p.id}` : got.use;
    const use = okUse.includes(raw as string) ? (raw as Use) : d.use;
    const size = p.unit ? Math.min(p.max, Math.max(p.min, Math.round(Number(got.size) || d.size))) : 0;
    places[p.id] = {
      use, size,
      ...(p.name ? { showName: got.showName ?? d.showName ?? true } : {}),
      ...(p.mobile ? { mobile: got.mobile ?? false } : {}),
      ...(p.frame ? { frame: (["circle", "rounded", "none"] as Frame[]).includes(got.frame as Frame) ? got.frame : d.frame, frameColor: /^#[0-9a-f]{6}$/i.test(got.frameColor ?? "") ? got.frameColor : d.frameColor } : {}),
      ...(p.box ? { box: got.box ?? d.box ?? true } : {}),
    };
  }
  const t = { ...DEFAULT_APPEARANCE.texts, ...(v?.texts ?? {}) };
  // Texto original de la portada (mencionaba PSE y tarjetas): se cambia por el nuevo si nunca se editó
  if (t.heroText === "Mugs, camisetas, pines, stickers y más. Paga con PSE, Visa o Mastercard y recíbelo en tu casa.") t.heroText = DEFAULT_APPEARANCE.texts.heroText;
  const h = { ...DEFAULT_APPEARANCE.hero, ...((v?.hero ?? {}) as Partial<HeroCfg>) };
  const clamp = (n: unknown, lo: number, hi: number, d: number) => { const x = Number(n); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const hero: HeroCfg = {
    mode: (["text", "image", "both"] as HeroMode[]).includes(h.mode) ? h.mode : "text",
    posX: clamp(h.posX, 0, 100, 50), posY: clamp(h.posY, 0, 100, 50), zoom: clamp(h.zoom, 100, 250, 100),
    height: (["sm", "md", "lg"] as const).includes(h.height) ? h.height : "md",
    m: (() => {
      const m = { ...DEFAULT_APPEARANCE.hero.m, ...((h.m ?? {}) as Partial<HeroCfg["m"]>) };
      return { posX: clamp(m.posX, 0, 100, 50), posY: clamp(m.posY, 0, 100, 50), zoom: clamp(m.zoom, 100, 250, 100), height: (["sm", "md", "lg"] as const).includes(m.height) ? m.height : "md" };
    })(),
    overlay: clamp(h.overlay, 0, 80, 35), align: h.align === "center" ? "center" : "left",
  };
  // Formato de los textos del banner: se valida y el texto simple queda igual al del formato
  const rich: RichTexts = {};
  for (const f of RICH_FIELDS) {
    const r = sanitizeRich((v?.rich as RichTexts | undefined)?.[f.key], f.max);
    if (r) { rich[f.key] = r; t[f.key] = r.map((l) => l.map((x) => x.t).join("")).join("\n"); }
  }
  return { places, texts: t, hero, ...(Object.keys(rich).length ? { rich } : {}) };
}

/** Imágenes disponibles (URL de cada versión), por clave */
export type BrandImages = Partial<Record<ImgKey, { light: string | null; dark: string | null }>>;

/** Qué imagen usar en un lugar. Si la elegida no se ha subido se usa el ícono o el logo principal;
 *  si no hay ninguna, la mascota original. */
export function resolveImage(place: Place, use: Use, imgs: BrandImages): { light: string | null; dark: string | null } | "default" | "none" {
  if (use === "none") return "none";
  if (use === "default") return "default";
  const first: ImgKey = use === "custom" ? placeKey(place) : (use as ImgKey);
  const order: ImgKey[] = first === "main" ? ["main", "icon"] : first === "icon" ? ["icon", "main"] : [first, "icon", "main"];
  for (const k of order) {
    const i = imgs[k];
    if (i && (i.light || i.dark)) return { light: i.light ?? i.dark, dark: i.dark ?? i.light };
  }
  return "default";
}
