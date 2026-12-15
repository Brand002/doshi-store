"use server";
import { revalidatePath } from "next/cache";
import { invalidateMemo } from "@/lib/memo";
import { requireAdmin } from "@/lib/auth";
import { SLIDE_MAX, SLIDE_MIN, setCardSlideMs } from "@/lib/store-settings";

export async function saveCardSlideAction(ms: number): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const n = Math.round(Number(ms));
  if (!Number.isFinite(n) || (n !== 0 && (n < SLIDE_MIN || n > SLIDE_MAX))) return { ok: false, error: "Tiempo inválido" };
  await setCardSlideMs(n);
  invalidateMemo(); revalidatePath("/", "layout");
  return { ok: true };
}
