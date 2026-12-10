"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { cancelEcGuide, generateEcGuide, saveEcSettings, testConnection, trackEcOrder, type EnvioclickSettings } from "@/lib/envioclick";
import { formatCOP } from "@/lib/utils";

export type EcState = { error?: string; ok?: string; rates?: { carrier: string; product: string; cost: number; price: number; days: number }[] } | undefined;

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
    return { ok: `${r.sandbox ? "🧪 Guía de prueba" : "✅ Guía"} creada con ${r.carrier}${r.tracker ? ` · N.º ${r.tracker}` : ""} · costo ${formatCOP(r.cost)}` };
  } catch (e) {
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
  };
  await saveEcSettings(s);
  // El costo del empaque es uno solo para toda la tienda (también lo usa Finanzas)
  const { getFinanceSettings, saveFinanceSettings } = await import("@/lib/finance");
  const fin = await getFinanceSettings();
  if (fin.packagingCost !== packagingCost) await saveFinanceSettings({ ...fin, packagingCost });
  refresh();
  return { ok: "Ajustes de envío guardados ✔" };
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
