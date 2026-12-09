// Apariencia de la tienda (compartido entre el servidor y el navegador): qué imagen sale en cada lugar,
// de qué tamaño, y los textos principales. Lo edita el admin en Panel → Apariencia de la tienda.

export type Slot = "main" | "icon"; // logo principal · ícono / mascota
export type Use = Slot | "default" | "none"; // default = mascota Doshi original · none = no mostrar
export type Place = "header" | "hero" | "footer" | "chat" | "pages" | "placeholder" | "pdf" | "favicon";
export type PlaceCfg = { use: Use; size: number; showName?: boolean; mobile?: boolean };

export type Texts = {
  nameA: string; nameB: string; // "Doshi" + "Store" (la segunda parte va en color)
  heroKicker: string; heroTitle: string; heroText: string;
  footerText: string;
  chatName: string; // nombre del asistente en el chat
};

export type Appearance = { places: Record<Place, PlaceCfg>; texts: Texts };

/** Lugares, en el orden del panel, con su rango de tamaño */
export const PLACES: { id: Place; title: string; where: string; unit: "px" | "%" | "mm" | null; min: number; max: number; name?: boolean; none?: boolean; mobile?: boolean }[] = [
  { id: "header", title: "Encabezado", where: "Arriba en todas las páginas de la tienda y en el panel", unit: "px", min: 24, max: 72, name: true },
  { id: "hero", title: "Portada", where: "El banner morado del inicio", unit: "px", min: 64, max: 280, none: true, mobile: true },
  { id: "footer", title: "Pie de página", where: "Abajo en todas las páginas", unit: "px", min: 20, max: 96, name: true, none: true },
  { id: "chat", title: "Chat", where: "Botón “¿Te ayudo?” y encabezado del chat", unit: "%", min: 50, max: 100 },
  { id: "pages", title: "Páginas", where: "Ingresar, recuperar contraseña, carrito vacío, ayuda, página no encontrada", unit: "px", min: 32, max: 160, none: true },
  { id: "placeholder", title: "Productos sin foto", where: "Imagen de relleno cuando un producto no tiene foto", unit: "%", min: 20, max: 90, none: true },
  { id: "pdf", title: "Comprobante PDF", where: "Arriba del comprobante de compra (solo PNG o JPG)", unit: "mm", min: 12, max: 40 },
  { id: "favicon", title: "Pestaña del navegador", where: "Ícono pequeño junto al título de la pestaña", unit: null, min: 0, max: 0 },
];

export const DEFAULT_APPEARANCE: Appearance = {
  places: {
    header: { use: "icon", size: 36, showName: true },
    hero: { use: "icon", size: 144, mobile: false },
    footer: { use: "icon", size: 32, showName: true },
    chat: { use: "icon", size: 80 },
    pages: { use: "icon", size: 64 },
    placeholder: { use: "icon", size: 50 },
    pdf: { use: "icon", size: 21 },
    favicon: { use: "icon", size: 0 },
  },
  texts: {
    nameA: "Doshi", nameB: "Store",
    heroKicker: "Tienda oficial", heroTitle: "El mundo de Doshi 💜",
    heroText: "Mugs, camisetas, pines, stickers y más. Paga con PSE, Visa o Mastercard y recíbelo en tu casa.",
    footerText: "Mugs, camisetas, pines, stickers y más del mundo Doshi.",
    chatName: "Doshi",
  },
};

export const USE_LABEL: Record<Use, string> = { main: "Logo principal", icon: "Ícono / mascota", default: "Mascota Doshi original", none: "No mostrar" };

/** Une lo guardado con los valores por defecto y limita los tamaños */
export function normalizeAppearance(v: Partial<Appearance> | null | undefined): Appearance {
  const places = { ...DEFAULT_APPEARANCE.places };
  for (const p of PLACES) {
    const got = (v?.places as Partial<Record<Place, Partial<PlaceCfg>>> | undefined)?.[p.id] ?? {};
    const d = DEFAULT_APPEARANCE.places[p.id];
    const okUse: Use[] = ["main", "icon", "default", ...(p.none ? (["none"] as Use[]) : [])];
    const use = okUse.includes(got.use as Use) ? (got.use as Use) : d.use;
    const size = p.unit ? Math.min(p.max, Math.max(p.min, Math.round(Number(got.size) || d.size))) : 0;
    places[p.id] = { use, size, ...(p.name ? { showName: got.showName ?? d.showName ?? true } : {}), ...(p.mobile ? { mobile: got.mobile ?? false } : {}) };
  }
  const t = { ...DEFAULT_APPEARANCE.texts, ...(v?.texts ?? {}) };
  return { places, texts: t };
}

/** Imágenes disponibles (URL de cada versión) */
export type BrandImages = Record<Slot, { light: string | null; dark: string | null }>;

/** Qué imagen usar en un lugar: si la elegida no se ha subido, se usa la otra; si no hay ninguna, la mascota original */
export function resolveImage(use: Use, imgs: BrandImages): { light: string | null; dark: string | null } | "default" | "none" {
  if (use === "none") return "none";
  if (use === "default") return "default";
  const order: Slot[] = use === "main" ? ["main", "icon"] : ["icon", "main"];
  for (const s of order) {
    const i = imgs[s];
    if (i.light || i.dark) return { light: i.light ?? i.dark, dark: i.dark ?? i.light };
  }
  return "default";
}
