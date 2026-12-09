"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { saveBrand, type BrandMode } from "@/lib/brand";
import { sniffImage } from "@/lib/security";

export type BrandState = { error?: string; ok?: string } | undefined;

async function readImage(f: FormDataEntryValue | null, label: string) {
  if (!(f instanceof File) || f.size === 0) return undefined;
  if (f.size > 2 * 1024 * 1024) throw new Error(`El logo ${label} es muy pesado (máximo 2 MB).`);
  const data = Buffer.from(await f.arrayBuffer());
  const mime = sniffImage(data);
  if (!mime || mime === "image/gif") throw new Error(`El logo ${label} debe ser una imagen PNG, JPG o WEBP.`);
  return { mime, data };
}

export async function saveBrandAction(_: BrandState, fd: FormData): Promise<BrandState> {
  await requireAdmin();
  const mode: BrandMode = fd.get("mode") === "full" ? "full" : "icon";
  const reset = String(fd.get("reset") ?? "");
  try {
    if (reset === "all") await saveBrand({ mode: "icon", light: null, dark: null });
    else if (reset === "dark") await saveBrand({ mode, dark: null });
    else await saveBrand({ mode, light: await readImage(fd.get("logo"), "del modo claro"), dark: await readImage(fd.get("logoDark"), "del modo oscuro") });
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/", "layout");
  return { ok: reset === "all" ? "Volviste al logo original de Doshi ✔" : reset === "dark" ? "Logo del modo oscuro quitado: se usa el del modo claro ✔" : "Logo guardado ✔ Ya se ve en toda la tienda." };
}
