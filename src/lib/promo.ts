import "server-only";
import { invalidateMemo, memo } from "./memo";
import { eq } from "drizzle-orm";
import { db, settings } from "@/db";

export type PromoBar = { text: string; active: boolean; link?: string | null; endsAt?: string | null; style?: "doshi" | "pink" | "dark" };

export async function getPromoBar(): Promise<PromoBar | null> {
  return memo("promo", promoBarDb);
}
async function promoBarDb(): Promise<PromoBar | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, "promo_bar")).catch(() => []);
  return (row?.value as PromoBar) ?? null;
}

/** La barra visible ahora mismo (activa y sin vencer), o null */
export async function getActivePromoBar() {
  const b = await getPromoBar().catch(() => null);
  if (!b || !b.active || !b.text.trim()) return null;
  if (b.endsAt && new Date(b.endsAt).getTime() < Date.now()) return null;
  return b;
}

export async function setPromoBar(value: PromoBar) {
  await db.insert(settings).values({ key: "promo_bar", value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
  invalidateMemo();
}
