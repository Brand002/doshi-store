import "server-only";
import { invalidateMemo, memo } from "./memo";
import { cache } from "react";
import { eq, inArray, like, or } from "drizzle-orm";
import { db, settings } from "@/db";
import { DEFAULT_APPEARANCE, PLACES, normalizeAppearance, resolveImage, type Appearance, type BrandImages, type ImgKey, type Place } from "./appearance";

/* Imágenes de la marca y configuración de apariencia. Hay dos imágenes compartidas (logo principal e ícono)
   y cada lugar puede tener la suya propia; todas con versión para modo claro y oscuro. Se guardan en la base
   de datos y se sirven en /api/logo?s=<clave>&t=light|dark&v=…; "v" cambia con cada subida (sin caché vieja). */

export type Theme = "light" | "dark";
type Img = { mime: string; v: string; w: number; h: number };
type Imgs = Partial<Record<ImgKey, Partial<Record<Theme, Img>>>>;
// "light"/"dark"/"mode" son del formato anterior (un solo logo): se leen como el logo principal
type Meta = { imgs?: Imgs; light?: Img; dark?: Img; mode?: "icon" | "full" };

const META = "brand";
const APPEARANCE = "appearance";
export const IMG_KEYS: ImgKey[] = ["main", "icon", "banner", "bannerm", ...PLACES.map((p) => `p:${p.id}` as ImgKey)];
const dataKey = (k: ImgKey, t: Theme) =>
  (k === "main" ? "brand_logo" : k === "icon" ? "brand_icon" : k === "banner" ? "brand_banner" : k === "bannerm" ? "brand_banner_m" : `brand_${k.replace(":", "_")}`) + (t === "dark" ? "_dark" : "");

function imgsOf(m: Meta): Imgs {
  if (m.imgs) return m.imgs;
  return { main: { ...(m.light ? { light: m.light } : {}), ...(m.dark ? { dark: m.dark } : {}) } };
}

const url = (k: ImgKey, t: Theme, i?: Img) => (i ? `/api/logo?s=${encodeURIComponent(k)}&t=${t}&v=${i.v}` : null);

export type BrandState = { images: BrandImages; appearance: Appearance };

/** Lo que necesita cada página (sin las imágenes): una consulta pequeña por petición */
export const getBrandState = cache((): Promise<BrandState> => memo("brand", brandStateDb));
async function brandStateDb(): Promise<BrandState> {
  const rows = await db.select().from(settings).where(inArray(settings.key, [META, APPEARANCE])).catch(() => []);
  const m = (rows.find((r) => r.key === META)?.value ?? {}) as Meta;
  const a = rows.find((r) => r.key === APPEARANCE)?.value as Partial<Appearance> | undefined;
  const imgs = imgsOf(m);
  const images: BrandImages = {};
  for (const k of IMG_KEYS) {
    const i = imgs[k];
    if (i?.light || i?.dark) images[k] = { light: url(k, "light", i.light), dark: url(k, "dark", i.dark) };
  }
  let appearance = normalizeAppearance(a);
  // Formato anterior con "logo completo": el encabezado mostraba solo la imagen
  if (!a && m.mode === "full") appearance = { ...appearance, places: { ...appearance.places, header: { ...appearance.places.header, use: "main", showName: false } } };
  return { images, appearance };
}

export async function getBrandImage(k: ImgKey, t: Theme): Promise<(Img & { data: Buffer }) | null> {
  if (!IMG_KEYS.includes(k)) return null;
  return memo(`brandimg:${k}:${t}`, () => brandImageDb(k, t), 10 * 60_000); // se limpia al guardar la apariencia
}
async function brandImageDb(k: ImgKey, t: Theme): Promise<(Img & { data: Buffer }) | null> {
  const rows = await db.select().from(settings).where(inArray(settings.key, [META, dataKey(k, t)])).catch(() => []);
  const info = imgsOf((rows.find((r) => r.key === META)?.value ?? {}) as Meta)[k]?.[t];
  const d = rows.find((r) => r.key === dataKey(k, t))?.value as { data?: string } | undefined;
  if (!info || !d?.data) return null;
  return { ...info, data: Buffer.from(d.data, "base64") };
}

/** La imagen que va en un lugar (para el PDF, que se arma en el servidor) */
export async function imageForPlace(place: Place, theme: Theme = "light") {
  const { images, appearance } = await getBrandState();
  const r = resolveImage(place, appearance.places[place].use, images);
  if (r === "none" || r === "default") return null;
  const src = theme === "dark" ? r.dark : r.light;
  if (!src) return null;
  const sp = new URLSearchParams(src.split("?")[1]);
  const img = await getBrandImage(sp.get("s") as ImgKey, sp.get("t") as Theme);
  return img ? { ...img, size: appearance.places[place].size } : null;
}

async function put(key: string, value: unknown) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

type Upload = { mime: string; data: Buffer };
/** Cambios de imágenes: imagen nueva · null = quitarla · undefined = dejarla como está */
export type ImageChanges = Partial<Record<ImgKey, Partial<Record<Theme, Upload | null>>>>;

export async function saveBrand(changes: ImageChanges, appearance?: Appearance) {
  const [row] = await db.select().from(settings).where(eq(settings.key, META));
  const imgs = imgsOf((row?.value ?? {}) as Meta);
  for (const k of IMG_KEYS) for (const t of ["light", "dark"] as const) {
    const c = changes[k]?.[t];
    if (c === null) {
      if (imgs[k]) delete imgs[k]![t];
      await db.delete(settings).where(eq(settings.key, dataKey(k, t)));
    } else if (c) {
      await put(dataKey(k, t), { data: c.data.toString("base64") });
      imgs[k] = { ...(imgs[k] ?? {}), [t]: { mime: c.mime, v: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, ...imageSize(c.data) } };
    }
  }
  await put(META, { imgs });
  if (appearance) await put(APPEARANCE, normalizeAppearance(appearance));
  invalidateMemo();
}

/** Volver todo a como venía: mascota Doshi, textos y tamaños originales */
export async function resetBrand() {
  await db.delete(settings).where(or(like(settings.key, "brand%"), eq(settings.key, APPEARANCE)));
  invalidateMemo();
}

export { DEFAULT_APPEARANCE };

/** Ancho y alto de un PNG, JPG, WEBP o GIF (para el comprobante PDF y para dibujarlo sin deformar) */
export function imageSize(b: Buffer): { w: number; h: number } {
  try {
    if (b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG") return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b.toString("ascii", 0, 3) === "GIF") return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
    if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
      const kind = b.toString("ascii", 12, 16);
      if (kind === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      if (kind === "VP8L") { const n = b.readUInt32LE(21); return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 }; }
      if (kind === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length - 9) {
        if (b[i] !== 0xff) { i++; continue; }
        const marker = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
        i += 2 + len;
      }
    }
  } catch { /* tamaño desconocido */ }
  return { w: 0, h: 0 };
}
