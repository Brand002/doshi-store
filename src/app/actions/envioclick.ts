"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { cancelEcGuide, generateEcGuide, quoteOrderGuide, redoEcGuide, saveEcSettings, testConnection, trackEcOrder, type EnvioclickSettings } from "@/lib/envioclick";
import { formatCOP } from "@/lib/utils";

export type EcState = { error?: string; ok?: string; quote?: { carrier: string; cost: number; days: number; kg: number; current: number | null }; rates?: { carrier: string; product: string; cost: number; price: number; days: number }[] } | undefined;

const num = (min: number, max: number) => z.coerce.number().min(min).max(max);
const refresh = () => { revalidatePath("/admin", "layout"); revalidatePath("/cuenta", "layout"); };

export async function generateEcGuideAction(_: EcState, fd: FormData): Promise<EcState> {
  await requireAdmin();
  const p = z.object({
    orderId: z.string().min(1).max(64),
    weight: num(0.1, 150), length: num(1, 300), width: num(1, 300), height: num(1, 300),
    pickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de recolección inválida"),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  try {
    const r = await generateEcGuide(p.data.orderId, { ...p.data, requestPickup: fd.get("requestPickup") === "on" });
    refresh();
    return { ok: `${r.sandbox ? "🧪 Guía de prueba" : "✅ Guía"} creada con ${r.carrier}${r.tracker ? ` · N.º ${r.tracker}` : ""} · costo ${formatCOP(r.cost)}${r.noteCut ? " · ⚠️ La nota del cliente era muy larga y no cupo completa en la guía: escríbela a mano en el paquete." : ""}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const pkgSchema = z.object({ orderId: z.string().min(1).max(64), weight: num(0.1, 150), length: num(1, 300), width: num(1, 300), height: num(1, 300) });

/** Solo cotiza (no gasta saldo) */
export async function quoteEcGuideAction(_: EcState, fd: FormData): Promise<EcState> {
  await requireAdmin();
  const p = pkgSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  try {
    const q = await quoteOrderGuide(p.data.orderId, p.data);
    return { quote: q };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Cancela la guía actual y genera otra con estas medidas */
export async function redoEcGuideAction(_: EcState, fd: FormData): Promise<EcState> {
  await requireAdmin();
  const p = pkgSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  try {
    const r = await redoEcGuide(p.data.orderId, p.data);
    refresh();
    return { ok: `✅ Guía nueva con ${r.carrier}${r.tracker ? ` · N.º ${r.tracker}` : ""} · costo ${formatCOP(r.cost)}. Descarga la etiqueta nueva y bota la anterior.` };
  } catch (e) {
    refresh();
    return { error: (e as Error).message };
  }
}

export async function cancelEcGuideAction(orderId: string): Promise<EcState> {
  await requireAdmin();
  try { await cancelEcGuide(orderId); refresh(); return { ok: "Guía cancelada" }; }
  catch (e) { return { error: (e as Error).message }; }
}

export async function trackEcAction(orderId: string): Promise<EcState> {
  await requireAdmin();
  try { const s = await trackEcOrder(orderId); refresh(); return { ok: `Estado: ${s}` }; }
  catch (e) { return { error: (e as Error).message }; }
}

export async function saveEcSettingsAction(_: EcState, fd: FormData): Promise<EcState> {
  await requireAdmin();
  const p = z.object({
    weight: num(0.1, 150), length: num(1, 300), width: num(1, 300), height: num(1, 300),
    packagingCost: num(0, 200000), roundTo: num(1, 10000), choose: z.enum(["cheapest", "fastest"]),
    unitWeight: num(1, 50000), packWeight: num(0, 20000),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { packagingCost, ...rest } = p.data;
  const s: EnvioclickSettings = {
    ...rest,
    margin: 0,
    chargePackaging: fd.get("chargePackaging") === "on",
    enabled: fd.get("enabled") === "on",
    sandbox: fd.get("sandbox") === "on",
    requestPickup: fd.get("requestPickup") === "on",
    autoGuide: fd.get("autoGuide") === "on",
    carriers: fd.getAll("carriers").map(String).filter((c) => c.length < 40).slice(0, 20),
    catPkgs: readCatPkgs(fd),
  };
  await saveEcSettings(s);
  // El costo del empaque es uno solo para toda la tienda (también lo usa Finanzas)
  const { getFinanceSettings, saveFinanceSettings } = await import("@/lib/finance");
  const fin = await getFinanceSettings();
  if (fin.packagingCost !== packagingCost) await saveFinanceSettings({ ...fin, packagingCost });
  refresh();
  return { ok: "Ajustes de envío guardados ✔" };
}

/** Empaque por categoría: pkg_<id>_l/_w/_h (los tres = empaque propio), pkg_<id>_s (cm que suma encima de otro empaque) y pkg_<id>_g (peso por defecto en g) */
function readCatPkgs(fd: FormData) {
  const out: Record<string, { length?: number; width?: number; height?: number; stack?: number; weight?: number }> = {};
  for (const [k] of fd) {
    const m = /^pkg_([\w-]{1,64})_l$/.exec(k);
    if (!m) continue;
    const g = (x: string) => Number(fd.get(`pkg_${m[1]}_${x}`));
    const [l, w, h, st, gr] = [g("l"), g("w"), g("h"), g("s"), g("g")];
    const e: { length?: number; width?: number; height?: number; stack?: number; weight?: number } = {};
    if (Number.isFinite(gr) && gr >= 1 && gr <= 50000) e.weight = Math.round(gr);
    if ([l, w, h].every((n) => Number.isFinite(n) && n >= 1 && n <= 300)) Object.assign(e, { length: l, width: w, height: h });
    if (Number.isFinite(st) && st > 0 && st <= 50) e.stack = st;
    if (Object.keys(e).length) out[m[1]] = e;
  }
  return out;
}

export async function testEcAction(): Promise<EcState> {
  await requireAdmin();
  try {
    const rates = await testConnection();
    return rates.length ? { ok: `Conexión correcta: ${rates.length} tarifas de Girardot a Bogotá`, rates } : { error: "Conectó, pero no llegaron tarifas" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
