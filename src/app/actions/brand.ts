"use server";
import { readUpload } from "@/lib/upload-server";
import { invalidateMemo } from "@/lib/memo";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { IMG_KEYS, resetBrand, saveBrand, type ImageChanges, type Theme } from "@/lib/brand";
import { PLACES, normalizeAppearance, type Appearance, type ImgKey } from "@/lib/appearance";
import { sniffImage } from "@/lib/security";

export type BrandState = { error?: string; ok?: string; at?: number } | undefined;

const label = (k: ImgKey) => k === "main" ? "El logo principal" : k === "icon" ? "El ícono" : k === "banner" ? "La imagen del banner (computador)" : k === "bannerm" ? "La imagen del banner (celular)" : `La imagen de “${PLACES.find((p) => `p:${p.id}` === k)?.title ?? k}”`;
const T: Record<Theme, string> = { light: "modo claro", dark: "modo oscuro" };
const clip = (s: unknown, max: number) => String(s ?? "").replace(/\r/g, "").slice(0, max);

export async function saveAppearanceAction(_: BrandState, fd: FormData): Promise<BrandState> {
  await requireAdmin();
  if (fd.get("reset") === "all") {
    await resetBrand();
    invalidateMemo(); revalidatePath("/", "layout");
    return { ok: "Todo volvió a como venía: mascota Doshi, textos y tamaños originales ✔", at: Date.now() };
  }
  let raw: Partial<Appearance>;
  try { raw = JSON.parse(String(fd.get("appearance") ?? "{}")); } catch { return { error: "Datos inválidos" }; }
  const a = normalizeAppearance(raw);
  const t = a.texts;
  a.texts = {
    nameA: clip(t.nameA, 30), nameB: clip(t.nameB, 30), heroKicker: clip(t.heroKicker, 60), heroTitle: clip(t.heroTitle, 80),
    heroText: clip(t.heroText, 300), footerText: clip(t.footerText, 300), chatName: clip(t.chatName, 30) || "Doshi",
  };
  if (!a.texts.nameA.trim() && !a.texts.nameB.trim()) return { error: "Escribe el nombre de la tienda." };

  const changes: ImageChanges = {};
  const removed = new Set(fd.getAll("remove").map(String));
  for (const s of IMG_KEYS) for (const th of ["light", "dark"] as const) {
    const key = `${s}_${th}`;
    const f = await readUpload(fd.get(key));
    if (f) {
      const max = 8; // las imágenes llegan ya reducidas desde el navegador; esto es solo un tope de seguridad
      if (f.size > max * 1024 * 1024) return { error: `${label(s)} (${T[th]}) pesa más de ${max} MB.` };
      const data = f.data;
      const mime = sniffImage(data);
      if (!mime || mime === "image/gif") return { error: `${label(s)} (${T[th]}) debe ser PNG, JPG o WEBP.` };
      (changes[s] ??= {})[th] = { mime, data };
    } else if (removed.has(key)) (changes[s] ??= {})[th] = null;
  }
  await saveBrand(changes, a);
  invalidateMemo(); revalidatePath("/", "layout");
  return { ok: "Apariencia guardada ✔ Ya se ve en toda la tienda.", at: Date.now() };
}
