import "server-only";
import { invalidateMemo } from "@/lib/memo";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, agentActions, categories, coupons } from "@/db";
import { CODE_RE, couponLabel, normalizeCode } from "@/lib/coupons";
import { setPromoBar } from "@/lib/promo";
import { formatCOP } from "@/lib/utils";

/* ───── Reglas de seguridad (guardrails) de las acciones que cambian la tienda ───── */
export const LIMITS = { maxPercent: 50, maxFixed: 50000, minFixed: 1000, maxDays: 60, maxPromoChars: 120 };

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha en formato AAAA-MM-DD");

export const couponInput = z.object({
  codigo: z.string().transform(normalizeCode).refine((c) => CODE_RE.test(c), "El código debe tener 3 a 20 letras/números (sin espacios)"),
  tipo: z.enum(["porcentaje", "valor_fijo"]),
  valor: z.number().int().positive(),
  minimo_compra: z.number().int().min(0).max(5_000_000).optional(),
  categoria: z.string().max(60).optional().describe("Nombre de la categoría si el cupón aplica solo a ella"),
  inicio: dateStr.optional(),
  fin: dateStr,
  max_usos: z.number().int().min(1).max(10000).optional(),
  descripcion: z.string().max(200).optional(),
}).superRefine((v, ctx) => {
  if (v.tipo === "porcentaje" && (v.valor < 1 || v.valor > LIMITS.maxPercent)) ctx.addIssue({ code: "custom", message: `El porcentaje debe estar entre 1 y ${LIMITS.maxPercent}%` });
  if (v.tipo === "valor_fijo" && (v.valor < LIMITS.minFixed || v.valor > LIMITS.maxFixed)) ctx.addIssue({ code: "custom", message: `El valor fijo debe estar entre ${formatCOP(LIMITS.minFixed)} y ${formatCOP(LIMITS.maxFixed)}` });
  const start = v.inicio ? new Date(`${v.inicio}T00:00:00-05:00`) : new Date();
  const end = new Date(`${v.fin}T23:59:59-05:00`);
  if (end.getTime() < Date.now()) ctx.addIssue({ code: "custom", message: "La fecha de fin ya pasó" });
  if (end.getTime() - start.getTime() > LIMITS.maxDays * 86400_000) ctx.addIssue({ code: "custom", message: `Un cupón puede durar máximo ${LIMITS.maxDays} días` });
  if (end < start) ctx.addIssue({ code: "custom", message: "La fecha de fin es antes del inicio" });
});
export type CouponInput = z.infer<typeof couponInput>;

export const promoBarInput = z.object({
  texto: z.string().trim().min(5).max(LIMITS.maxPromoChars),
  enlace: z.string().regex(/^\/[^\s]*$/, "El enlace debe ser una ruta de la tienda, ej: /?categoria=pines").optional(),
  fin: dateStr.optional(),
  estilo: z.enum(["doshi", "pink", "dark"]).optional(),
});

export async function describeCoupon(v: CouponInput) {
  let cat = "toda la tienda";
  if (v.categoria) {
    const id = await categoryIdByName(v.categoria);
    if (!id) throw new Error(`No existe la categoría "${v.categoria}"`);
    cat = v.categoria;
  }
  const label = couponLabel({ type: v.tipo === "porcentaje" ? "percent" : "fixed", value: v.valor });
  return `Cupón ${v.codigo}: ${label} en ${cat}${v.minimo_compra ? `, compra mínima ${formatCOP(v.minimo_compra)}` : ""}, ${v.inicio ? `del ${v.inicio} ` : "desde hoy "}hasta el ${v.fin}${v.max_usos ? `, máximo ${v.max_usos} usos` : ""}`;
}

async function categoryIdByName(name: string) {
  const all = await db.select({ id: categories.id, name: categories.name }).from(categories);
  const q = name.trim().toLowerCase();
  return all.find((c) => c.name.toLowerCase() === q)?.id ?? all.find((c) => c.name.toLowerCase().includes(q) || q.includes(c.name.toLowerCase()))?.id ?? null;
}

/** Ejecuta una acción que el admin CONFIRMÓ. Se vuelve a validar todo antes de aplicar. */
export async function executeAction(id: string, adminName: string) {
  const [a] = await db.select().from(agentActions).where(eq(agentActions.id, id));
  if (!a) throw new Error("La acción no existe");
  if (a.status !== "pending") throw new Error("Esta acción ya fue decidida");
  let result = "";
  try {
    if (a.type === "create_coupon") {
      const v = couponInput.parse(a.payload);
      const [dup] = await db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, v.codigo));
      if (dup) throw new Error(`Ya existe un cupón con el código ${v.codigo}`);
      const categoryId = v.categoria ? await categoryIdByName(v.categoria) : null;
      if (v.categoria && !categoryId) throw new Error(`No existe la categoría "${v.categoria}"`);
      await db.insert(coupons).values({
        code: v.codigo, type: v.tipo === "porcentaje" ? "percent" : "fixed", value: v.valor, minSubtotal: v.minimo_compra ?? 0, categoryId,
        startsAt: v.inicio ? new Date(`${v.inicio}T00:00:00-05:00`) : null, endsAt: new Date(`${v.fin}T23:59:59-05:00`),
        maxUses: v.max_usos ?? null, description: v.descripcion ?? null, createdBy: `agente (aprobado por ${adminName})`,
      });
      result = `Cupón ${v.codigo} creado ✔`;
    } else if (a.type === "disable_coupon") {
      const code = normalizeCode(String((a.payload as { codigo?: string }).codigo ?? ""));
      const r = await db.update(coupons).set({ active: false }).where(eq(coupons.code, code)).returning({ id: coupons.id });
      if (!r.length) throw new Error(`No existe el cupón ${code}`);
      result = `Cupón ${code} desactivado ✔`;
    } else if (a.type === "set_promo_bar") {
      const v = promoBarInput.parse(a.payload);
      await setPromoBar({ text: v.texto, active: true, link: v.enlace ?? null, endsAt: v.fin ? new Date(`${v.fin}T23:59:59-05:00`).toISOString() : null, style: v.estilo ?? "doshi" });
      invalidateMemo(); revalidatePath("/", "layout");
      result = "Barra de promoción publicada en la tienda ✔";
    } else if (a.type === "hide_promo_bar") {
      await setPromoBar({ text: "", active: false });
      invalidateMemo(); revalidatePath("/", "layout");
      result = "Barra de promoción quitada ✔";
    } else throw new Error("Tipo de acción desconocido");
    await db.update(agentActions).set({ status: "done", result, decidedAt: new Date() }).where(eq(agentActions.id, id));
    return { ok: true, result };
  } catch (e) {
    const msg = e instanceof z.ZodError ? e.issues[0].message : (e as Error).message;
    await db.update(agentActions).set({ status: "failed", result: msg, decidedAt: new Date() }).where(eq(agentActions.id, id));
    return { ok: false, result: msg };
  }
}
