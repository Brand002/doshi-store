import "server-only";
import { cache } from "react";
import { eq, inArray } from "drizzle-orm";
import { db, settings } from "@/db";
import { DEFAULT_APPEARANCE, normalizeAppearance, resolveImage, type Appearance, type BrandImages, type Place, type Slot } from "./appearance";

/* Imágenes de la marca (logo principal e ícono, cada uno con versión para modo claro y oscuro) y la
   configuración de apariencia. Las imágenes se guardan en la base de datos y se sirven en
   /api/logo?s=main|icon&t=light|dark&v=…; "v" cambia con cada subida para no ver la vieja en caché. */

export type Theme = "light" | "dark";
type Img = { mime: string; v: string; w: number; h: number };
type Imgs = Record<Slot, Partial<Record<Theme, Img>>>;
// "light"/"dark"/"mode" son del formato anterior (un solo logo): se leen como el logo principal
type Meta = { imgs?: Imgs; light?: Img; dark?: Img; mode?: "icon" | "full" };

const META = "brand";
const APPEARANCE = "appearance";
const DATA: Record<Slot, Record<Theme, string>> = {
  main: { light: "brand_logo", dark: "brand_logo_dark" },
  icon: { light: "brand_icon", dark: "brand_icon_dark" },
};

function imgsOf(m: Meta): Imgs {
  if (m.imgs) return { main: m.imgs.main ?? {}, icon: m.imgs.icon ?? {} };
  return { main: { ...(m.light ? { light: m.light } : {}), ...(m.dark ? { dark: m.dark } : {}) }, icon: {} };
}

const url = (s: Slot, t: Theme, i?: Img) => (i ? `/api/logo?s=${s}&t=${t}&v=${i.v}` : null);

export type BrandState = { images: BrandImages; appearance: Appearance };

/** Lo que necesita cada página (sin las imágenes): una consulta pequeña por petición */
export const getBrandState = cache(async (): Promise<BrandState> => {
  const rows = await db.select().from(settings).where(inArray(settings.key, [META, APPEARANCE])).catch(() => []);
  const m = (rows.find((r) => r.key === META)?.value ?? {}) as Meta;
  const a = rows.find((r) => r.key === APPEARANCE)?.value as Partial<Appearance> | undefined;
  const imgs = imgsOf(m);
  const images: BrandImages = {
    main: { light: url("main", "light", imgs.main.light), dark: url("main", "dark", imgs.main.dark) },
    icon: { light: url("icon", "light", imgs.icon.light), dark: url("icon", "dark", imgs.icon.dark) },
  };
  let appearance = normalizeAppearance(a);
  // Formato anterior con "logo completo": el encabezado mostraba solo la imagen
  if (!a && m.mode === "full") appearance = { ...appearance, places: { ...appearance.places, header: { ...appearance.places.header, use: "main", showName: false } } };
  return { images, appearance };
});

export async function getBrandImage(s: Slot, t: Theme): Promise<(Img & { data: Buffer }) | null> {
  const rows = await db.select().from(settings).where(inArray(settings.key, [META, DATA[s][t]])).catch(() => []);
  const info = imgsOf((rows.find((r) => r.key === META)?.value ?? {}) as Meta)[s][t];
  const d = rows.find((r) => r.key === DATA[s][t])?.value as { data?: string } | undefined;
  if (!info || !d?.data) return null;
  return { ...info, data: Buffer.from(d.data, "base64") };
}

/** La imagen que va en un lugar (para el PDF, que se arma en el servidor) */
export async function imageForPlace(place: Place, theme: Theme = "light") {
  const { images, appearance } = await getBrandState();
  const r = resolveImage(appearance.places[place].use, images);
  if (r === "none" || r === "default") return null;
  const src = theme === "dark" ? r.dark : r.light;
  const sp = src ? new URLSearchParams(src.split("?")[1]) : null;
  if (!sp) return null;
  const img = await getBrandImage(sp.get("s") as Slot, sp.get("t") as Theme);
  return img ? { ...img, size: appearance.places[place].size } : null;
}

async function put(key: string, value: unknown) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

type Upload = { mime: string; data: Buffer };
/** Cambios de imágenes: imagen nueva · null = quitarla · undefined = dejarla como está */
export type ImageChanges = Partial<Record<Slot, Partial<Record<Theme, Upload | null>>>>;

export async function saveBrand(changes: ImageChanges, appearance?: Appearance) {
  const [row] = await db.select().from(settings).where(eq(settings.key, META));
  const imgs = imgsOf((row?.value ?? {}) as Meta);
  for (const s of ["main", "icon"] as const) for (const t of ["light", "dark"] as const) {
    const c = changes[s]?.[t];
    if (c === null) { delete imgs[s][t]; await db.delete(settings).where(eq(settings.key, DATA[s][t])); }
    else if (c) {
      await put(DATA[s][t], { data: c.data.toString("base64") });
      imgs[s][t] = { mime: c.mime, v: `${Date.now().toString(36)}${s[0]}${t[0]}`, ...imageSize(c.data) };
    }
  }
  await put(META, { imgs });
  if (appearance) await put(APPEARANCE, normalizeAppearance(appearance));
}

/** Volver todo a como venía: mascota Doshi, textos y tamaños originales */
export async function resetBrand() {
  await db.delete(settings).where(inArray(settings.key, [META, APPEARANCE, ...Object.values(DATA).flatMap((x) => Object.values(x))]));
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
