"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, expenses, products } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { EXPENSE_CATEGORIES, getFinanceSettings, saveFinanceSettings, type FinanceSettings } from "@/lib/finance";

export type FinState = { error?: string; ok?: string } | undefined;
const money = (v: FormDataEntryValue | null) => {
  const n = Math.round(Number(String(v ?? "").replace(/[^\d.-]/g, "")));
  return Number.isFinite(n) ? n : NaN;
};

const expenseSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  category: z.enum(EXPENSE_CATEGORIES, { errorMap: () => ({ message: "Elige una categoría" }) }),
  description: z.string().trim().max(200).default(""),
});

export async function addExpenseAction(_: FinState, fd: FormData): Promise<FinState> {
  await requireAdmin();
  const p = expenseSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const amount = money(fd.get("amount"));
  if (!(amount > 0) || amount > 1_000_000_000) return { error: "Escribe un valor mayor a 0" };
  await db.insert(expenses).values({ date: new Date(`${p.data.date}T12:00:00-05:00`), category: p.data.category, description: p.data.description, amount });
  revalidatePath("/admin/finanzas");
  return { ok: "Gasto guardado ✔" };
}

export async function deleteExpenseAction(id: string) {
  await requireAdmin();
  await db.delete(expenses).where(eq(expenses.id, id));
  revalidatePath("/admin/finanzas");
}

export async function updateProductCostAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") || "");
  const raw = String(fd.get("cost") ?? "").trim();
  const cost = raw === "" ? null : money(raw);
  if (!id || (cost !== null && !(cost >= 0))) return;
  await db.update(products).set({ cost }).where(eq(products.id, id));
  revalidatePath("/admin/finanzas");
}

export async function saveFinanceSettingsAction(_: FinState, fd: FormData): Promise<FinState> {
  await requireAdmin();
  const cur = await getFinanceSettings();
  const num = (k: string, max: number) => { const n = Number(String(fd.get(k) ?? "").replace(",", ".")); return Number.isFinite(n) && n >= 0 && n <= max ? n : NaN; };
  const next: FinanceSettings = {
    commissionPct: num("commissionPct", 20),
    commissionFixed: num("commissionFixed", 100000),
    iva: num("iva", 50),
    shippingRealCost: num("shippingRealCost", 1_000_000),
    packagingCost: num("packagingCost", 1_000_000),
    fixedCosts: [],
    fixedSince: /^\d{4}-(0[1-9]|1[0-2])$/.test(String(fd.get("fixedSince") ?? "")) ? String(fd.get("fixedSince")) : cur.fixedSince,
  };
  if (Object.values(next).some((v) => typeof v === "number" && Number.isNaN(v))) return { error: "Revisa los valores: deben ser números positivos." };
  const names = fd.getAll("fixedName").map(String), amounts = fd.getAll("fixedAmount");
  names.forEach((n, i) => {
    const name = n.trim().slice(0, 80), amount = money(amounts[i] ?? "");
    if (name && amount > 0) next.fixedCosts.push({ name, amount });
  });
  if (next.fixedCosts.length > 30) return { error: "Máximo 30 gastos fijos." };
  await saveFinanceSettings({ ...cur, ...next });
  revalidatePath("/admin/finanzas");
  return { ok: "Ajustes guardados ✔" };
}
