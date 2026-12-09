import "server-only";
import { cache } from "react";
import { eq, inArray } from "drizzle-orm";
import { db, settings } from "@/db";

/* Logo de la tienda que el admin puede cambiar: uno para el modo claro y, opcional, otro para el modo oscuro
   (la página muestra el que corresponda sola). Las imágenes se guardan en la base de datos y se sirven en
   /api/logo?v=… (claro) y /api/logo?t=dark&v=… (oscuro); "v" cambia con cada subida para no ver la vieja en caché. */

export type BrandMode = "icon" | "full"; // icon = imagen + nombre de la tienda · full = la imagen es el logo completo
export type Theme = "light" | "dark";
type Img = { mime: string; v: string; w: number; h: number };
type Meta = { mode?: BrandMode; light?: Img; dark?: Img };
export type Brand = { mode: BrandMode; src: string | null; srcDark: string | null };

const META = "brand";
const DATA: Record<Theme, string> = { light: "brand_logo", dark: "brand_logo_dark" };

const url = (t: Theme, i?: Img) => (i ? `/api/logo?${t === "dark" ? "t=dark&" : ""}v=${i.v}` : null);

async function meta(): Promise<Meta> {
  const [row] = await db.select().from(settings).where(eq(settings.key, META)).catch(() => []);
  return (row?.value ?? {}) as Meta;
}

/** Lo que necesita cada página (sin las imágenes): una consulta pequeña por petición */
export const getBrand = cache(async (): Promise<Brand> => {
  const m = await meta();
  return { mode: m.mode === "full" ? "full" : "icon", src: url("light", m.light), srcDark: url("dark", m.dark) };
});

export async function getBrandLogo(t: Theme = "light"): Promise<(Img & { data: Buffer }) | null> {
  const rows = await db.select().from(settings).where(inArray(settings.key, [META, DATA[t]])).catch(() => []);
  const m = (rows.find((r) => r.key === META)?.value ?? {}) as Meta;
  const d = rows.find((r) => r.key === DATA[t])?.value as { data?: string } | undefined;
  const info = m[t];
  if (!info || !d?.data) return null;
  return { ...info, data: Buffer.from(d.data, "base64") };
}

async function put(key: string, value: unknown) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/**
 * Guarda los cambios del logo.
 * light / dark: imagen nueva · null = quitarla · undefined = dejarla como está.
 */
export async function saveBrand(opts: { mode: BrandMode; light?: { mime: string; data: Buffer } | null; dark?: { mime: string; data: Buffer } | null }) {
  const m = await meta();
  const next: Meta = { ...m, mode: opts.mode };
  for (const t of ["light", "dark"] as const) {
    const img = opts[t];
    if (img === null) {
      delete next[t];
      await db.delete(settings).where(eq(settings.key, DATA[t]));
    } else if (img) {
      await put(DATA[t], { data: img.data.toString("base64") });
      next[t] = { mime: img.mime, v: Date.now().toString(36) + t[0], ...imageSize(img.data) };
    }
  }
  await put(META, next);
}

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
