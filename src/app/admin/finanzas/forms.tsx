"use client";
import { useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { addExpenseAction, saveFinanceSettingsAction } from "@/app/actions/finance";
import { SubmitButton, FormMessage } from "@/components/forms/submit-button";
import type { FinanceSettings } from "@/lib/finance";

export function ExpenseForm({ categories, today }: { categories: readonly string[]; today: string }) {
  const [state, action] = useFormState(addExpenseAction, undefined);
  const form = useRef<HTMLFormElement>(null);
  // Después de guardar se limpia el formulario para anotar el siguiente gasto
  useEffect(() => { if (state?.ok) form.current?.reset(); }, [state]);
  return (
    <form ref={form} action={action} className="card space-y-3 p-5">
      <h2 className="text-lg font-black">➕ Anotar un gasto</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">Fecha</label><input name="date" type="date" required defaultValue={today} className="input" /></div>
        <div><label className="label">Valor (COP)</label><input name="amount" type="number" min={1} step={1} required className="input" placeholder="45000" /></div>
      </div>
      <div><label className="label">Categoría</label>
        <select name="category" required className="input" defaultValue="">
          <option value="" disabled>Elige una…</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select></div>
      <div><label className="label">Descripción</label><input name="description" maxLength={200} className="input" placeholder="Ej: 50 bolsas kraft con logo" /></div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Guardando…">Guardar gasto</SubmitButton>
    </form>
  );
}

export function SettingsForm({ s }: { s: FinanceSettings }) {
  const [state, action] = useFormState(saveFinanceSettingsAction, undefined);
  const [rows, setRows] = useState(s.fixedCosts.length ? s.fixedCosts : [{ name: "", amount: 0 }]);
  const total = rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  return (
    <form action={action} className="grid gap-6 lg:grid-cols-2">
      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-black">💳 Comisión de Wompi y costos por pedido</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">Comisión (%)</label><input name="commissionPct" type="number" step="0.01" min={0} defaultValue={s.commissionPct} className="input" /></div>
          <div><label className="label">Valor fijo (COP)</label><input name="commissionFixed" type="number" min={0} defaultValue={s.commissionFixed} className="input" /></div>
          <div><label className="label">IVA comisión (%)</label><input name="iva" type="number" min={0} defaultValue={s.iva} className="input" /></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Costo real del envío por pedido</label><input name="shippingRealCost" type="number" min={0} defaultValue={s.shippingRealCost} className="input" /></div>
          <div><label className="label">Empaque por pedido</label><input name="packagingCost" type="number" min={0} defaultValue={s.packagingCost} className="input" /></div>
        </div>
        <p className="text-xs text-gray-500">Comisión de Wompi por pedido = (total × % + valor fijo) × (1 + IVA). El envío real y el empaque se restan una vez por pedido.</p>
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-black">🏠 Gastos fijos al mes</h2>
        <p className="text-xs text-gray-500">Lo que pagas cada mes para tener la tienda (hosting, base de datos…). Los pagos anuales ponlos divididos entre 12.</p>
        <div className="flex flex-wrap items-center gap-2 text-sm"><label htmlFor="fixedSince" className="font-semibold">Se cuentan desde:</label>
          <input id="fixedSince" name="fixedSince" type="month" defaultValue={s.fixedSince} className="input w-44" />
          <span className="text-xs text-gray-500">(antes usas los planes gratis)</span></div>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex gap-2">
              <input name="fixedName" value={r.name} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} className="input min-w-0 flex-1" placeholder="Ej: Render Starter" maxLength={80} />
              <input name="fixedAmount" type="number" min={0} value={r.amount || ""} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, amount: Number(e.target.value) } : x))} className="input w-32" placeholder="COP" />
              <button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="btn-ghost px-3 text-red-600" aria-label="Quitar">✕</button>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setRows([...rows, { name: "", amount: 0 }])} className="btn-secondary px-3 py-1.5 text-xs">+ Agregar gasto fijo</button>
          <p className="text-sm">Total al mes: <b>{new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(total)}</b></p>
        </div>
      </section>
      <div className="space-y-2 lg:col-span-2">
        <FormMessage state={state} />
        <SubmitButton className="btn-primary" pendingText="Guardando…">Guardar ajustes</SubmitButton>
      </div>
    </form>
  );
}
