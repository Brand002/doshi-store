import "server-only";
import { invalidateMemo, memo } from "./memo";
import { eq } from "drizzle-orm";
import { db, settings } from "@/db";

/** Cada cuánto cambian las fotos en las tarjetas de la tienda (milisegundos; 0 = no cambian) */
export const SLIDE_DEFAULT = 2000;
export const SLIDE_MIN = 1000;
export const SLIDE_MAX = 15000;

export async function getCardSlideMs() {
  return memo("slideMs", cardSlideMsDb);
}
async function cardSlideMsDb() {
  const [row] = await db.select().from(settings).where(eq(settings.key, "card_slide_ms")).catch(() => []);
  const v = Number((row?.value as { ms?: number } | undefined)?.ms);
  return Number.isFinite(v) ? v : SLIDE_DEFAULT;
}

export async function setCardSlideMs(ms: number) {
  const value = { ms };
  await db.insert(settings).values({ key: "card_slide_ms", value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
  invalidateMemo();
}
