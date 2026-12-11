import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, categories, products } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { EXPENSE_CATEGORIES, allMonths, currentMonth, lastMonths, monthLabel, monthReport, shiftMonth, wompiFee } from "@/lib/finance";
import { deleteExpenseAction, updateProductCostAction } from "@/app/actions/finance";
import { ConfirmButton } from "@/app/admin/confirm-button";
import { formatCOP, formatDate } from "@/lib/utils";
import { ExpenseForm, SettingsForm } from "./forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Finanzas" };

const TABS = [
  { id: "resumen", label: "📊 Resumen" },
  { id: "productos", label: "🏷️ Costos y ganancia por producto" },
  { id: "gastos", label: "🧾 Gastos" },
  { id: "informes", label: "📥 Informes en Excel" },
  { id: "ajustes", label: "⚙️ Ajustes" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const pct = (n: number) => `${(n * 100).toFixed(1).replace(".", ",")} %`;
const signed = (n: number) => <span className={n < 0 ? "text-red-600" : "text-emerald-700"}>{formatCOP(n)}</span>;

export default async function FinanzasPage({ searchParams }: { searchParams: { mes?: string; tab?: string } }) {
  await requireAdmin();
  const ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(searchParams.mes ?? "") ? searchParams.mes! : currentMonth();
  const tab: Tab = (TABS.some((t) => t.id === searchParams.tab) ? searchParams.tab : "resumen") as Tab;
  const href = (p: { mes?: string; tab?: string }) => `/admin/finanzas?${new URLSearchParams({ mes: p.mes ?? ym, tab: p.tab ?? tab })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-doshi-950">Finanzas</h1>
          <p className="text-sm text-gray-500">Ventas pagadas, comisión de Wompi, costos, gastos y lo que realmente te queda.</p>
        </div>
        {tab !== "productos" && tab !== "ajustes" && tab !== "informes" && (
          <div className="flex items-center gap-1 rounded-xl border border-doshi-200 bg-white p-1">
            <Link href={href({ mes: shiftMonth(ym, -1) })} className="btn-ghost px-3 py-1.5" aria-label="Mes anterior">‹</Link>
            <span className="min-w-36 text-center text-sm font-black text-doshi-900">{monthLabel(ym)}</span>
            <Link href={href({ mes: shiftMonth(ym, 1) })} className="btn-ghost px-3 py-1.5" aria-label="Mes siguiente">›</Link>
          </div>
        )}
      </div>
      <nav className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link key={t.id} href={href({ tab: t.id })}
            className={`rounded-full px-4 py-2 text-sm font-bold ${tab === t.id ? "bg-doshi-700 text-white" : "bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-doshi-50"}`}>{t.label}</Link>
        ))}
      </nav>
      {tab === "resumen" && <Resumen ym={ym} />}
      {tab === "productos" && <Productos />}
      {tab === "gastos" && <Gastos ym={ym} />}
      {tab === "ajustes" && <Ajustes />}
      {tab === "informes" && <Informes />}
    </div>
  );
}

async function Resumen({ ym }: { ym: string }) {
  const [r, months] = await Promise.all([monthReport(ym), lastMonths(ym, 6)]);
  const t = r.totals;
  const cards = [
    { label: "Ventas (pagó el cliente)", value: formatCOP(t.sales), sub: `${t.orders} pedido${t.orders === 1 ? "" : "s"} pagado${t.orders === 1 ? "" : "s"}` },
    { label: "Comisión Wompi + IVA", value: formatCOP(t.fees), sub: t.sales ? `${pct(t.fees / t.sales)} de las ventas` : "—" },
    { label: "Te llegó a la cuenta", value: formatCOP(t.net), sub: "Ventas − comisión" },
    { label: "Ganancia de las ventas", value: formatCOP(t.profit), sub: "Menos productos, envíos y empaques", strong: true },
  ];
  const steps: [string, number, string?][] = [
    ["Ventas (lo que pagaron los clientes)", t.sales],
    ["− Comisión de Wompi + IVA", -t.fees],
    ["− Costo de los productos vendidos", -t.productCost],
    ["− Envíos reales y empaques", -t.shipping],
    ["= Ganancia de las ventas", t.profit, "b"],
    ["− Otros gastos del mes", -t.expenses, ""],
    ["− Gastos fijos del mes", -t.fixed],
    ["= RESULTADO DEL MES", r.result, "big"],
  ];
  return (
    <div className="space-y-6">
      {(t.missingCost > 0 || t.tests > 0) && (
        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {t.missingCost > 0 && <p>⚠️ {t.missingCost} pedido{t.missingCost === 1 ? "" : "s"} con productos sin costo de compra: la ganancia sale más alta de lo real. <Link href="/admin/finanzas?tab=productos" className="font-bold underline">Poner costos</Link></p>}
          {t.tests > 0 && <p>🧪 Incluye {t.tests} pago{t.tests === 1 ? "" : "s"} de prueba (pasarela simulada).</p>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className={`card p-5 ${c.strong ? "ring-2 ring-doshi-300" : ""}`}>
            <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{c.label}</p>
            <p className="mt-2 text-2xl font-black text-doshi-900">{c.value}</p>
            <p className="text-xs text-gray-500">{c.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-black">¿Cuánto te queda en {monthLabel(ym).toLowerCase()}?</h2>
          <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
            {steps.map(([k, v, s]) => (
              <tr key={k} className={s === "big" ? "bg-doshi-50 text-base" : ""}>
                <td className={`py-2 pl-2 ${s ? "font-black" : ""}`}>{k}</td>
                <td className={`py-2 pr-2 text-right ${s ? "font-black" : ""}`}>{s === "big" ? signed(v) : formatCOP(Math.abs(v))}</td>
              </tr>
            ))}
          </tbody></table>
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="text-lg font-black">🎯 Punto de equilibrio</h2>
          <p className="text-sm text-gray-600">Gastos fijos al mes: <b>{formatCOP(t.fixedMonthly)}</b>{t.fixed === 0 && t.fixedMonthly > 0 && <span className="text-xs text-gray-500"> (desde {monthLabel(r.settings.fixedSince).toLowerCase()})</span>}</p>
          <p className="text-sm text-gray-600">Ganancia promedio por pedido: <b>{t.orders ? formatCOP(Math.round(r.avgProfit)) : "aún sin ventas"}</b></p>
          <p className="rounded-xl bg-doshi-50 p-3 text-center">
            {r.breakEven != null
              ? <>Necesitas <b className="text-2xl text-doshi-800">{r.breakEven}</b> pedido{r.breakEven === 1 ? "" : "s"} al mes para cubrir los gastos fijos{t.orders >= r.breakEven ? " ✅ ¡ya lo lograste!" : ` (llevas ${t.orders})`}.</>
              : <span className="text-sm text-gray-500">Se calcula cuando haya ventas con ganancia en el mes.</span>}
          </p>
          <Link href="/admin/finanzas?tab=ajustes" className="text-xs font-bold text-doshi-700">Editar gastos fijos →</Link>
        </section>
      </div>

      <section className="card overflow-hidden">
        <h2 className="p-5 pb-2 text-lg font-black">Por tipo de producto</h2>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
          <thead className="bg-gray-50"><tr><th className="th">Tipo</th><th className="th text-right">Unidades</th><th className="th text-right">Ventas</th><th className="th text-right">Comisión Wompi</th><th className="th text-right">Costo productos</th><th className="th text-right">Ganancia*</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {r.categories.length ? r.categories.map((c) => (
              <tr key={c.name}><td className="td font-bold">{c.name}</td><td className="td text-right">{c.units}</td><td className="td text-right">{formatCOP(c.sales)}</td><td className="td text-right">{formatCOP(c.fee)}</td><td className="td text-right">{formatCOP(c.cost)}</td><td className="td text-right font-bold">{signed(c.profit)}</td></tr>
            )) : <tr><td colSpan={6} className="td py-8 text-center text-gray-500">No hay ventas pagadas en este mes.</td></tr>}
          </tbody>
        </table></div>
        <p className="px-5 pb-4 pt-2 text-xs text-gray-500">* Sin envíos ni empaques (esos se cuentan por pedido). La comisión se reparte según lo que pesa cada producto en el pedido.</p>
      </section>

      <section className="card overflow-hidden">
        <h2 className="p-5 pb-2 text-lg font-black">Pedidos pagados del mes</h2>
        <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-sm">
          <thead className="bg-gray-50"><tr><th className="th">Pedido</th><th className="th">Pagado</th><th className="th">Cliente</th><th className="th text-right">Pagó</th><th className="th text-right">Comisión</th><th className="th text-right">Te llegó</th><th className="th text-right">Productos</th><th className="th text-right">Envío + empaque</th><th className="th text-right">Ganancia</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {r.orders.length ? r.orders.map((o) => (
              <tr key={o.id}>
                <td className="td whitespace-nowrap"><Link href={`/admin/pedidos/${o.id}`} className="font-bold text-doshi-700 hover:underline">{o.reference}</Link>{o.test && <span className="badge ml-1 bg-amber-100 text-amber-800">prueba</span>}</td>
                <td className="td whitespace-nowrap text-xs text-gray-500">{formatDate(o.paidAt)}</td>
                <td className="td">{o.customer}</td>
                <td className="td text-right">{formatCOP(o.total)}</td>
                <td className="td text-right text-gray-500">{formatCOP(o.fee)}</td>
                <td className="td text-right">{formatCOP(o.net)}</td>
                <td className="td text-right">{o.missingCost ? <span title="Falta el costo de compra de algún producto" className="text-amber-700">{formatCOP(o.productCost)} ⚠️</span> : formatCOP(o.productCost)}</td>
                <td className="td text-right text-gray-500">{formatCOP(o.shippingReal + o.packaging)}</td>
                <td className="td text-right font-bold">{signed(o.profit)}</td>
              </tr>
            )) : <tr><td colSpan={9} className="td py-8 text-center text-gray-500">No hay pedidos pagados en este mes.</td></tr>}
          </tbody>
        </table></div>
      </section>

      <section className="card overflow-hidden">
        <h2 className="p-5 pb-2 text-lg font-black">Últimos 6 meses</h2>
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
          <thead className="bg-gray-50"><tr><th className="th">Mes</th><th className="th text-right">Pedidos</th><th className="th text-right">Ventas</th><th className="th text-right">Ganancia ventas</th><th className="th text-right">Otros gastos</th><th className="th text-right">Gastos fijos</th><th className="th text-right">Resultado</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {months.map((m) => (
              <tr key={m.month} className={m.month === ym ? "bg-doshi-50" : ""}>
                <td className="td font-bold"><Link href={`/admin/finanzas?mes=${m.month}`} className="hover:underline">{monthLabel(m.month)}</Link></td>
                <td className="td text-right">{m.orders}</td><td className="td text-right">{formatCOP(m.sales)}</td><td className="td text-right">{formatCOP(m.profit)}</td>
                <td className="td text-right">{formatCOP(m.expenses)}</td><td className="td text-right">{formatCOP(m.fixed)}</td><td className="td text-right font-bold">{signed(m.result)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
      <p className="text-xs text-gray-500">La comisión de Wompi es un cálculo con la tarifa de Ajustes; el valor exacto de cada pago lo ves en el panel de Wompi. <a href={`/api/admin/finanzas/excel?mes=${ym}`} className="font-bold text-doshi-700">⬇ Descargar el mes en Excel</a></p>
    </div>
  );
}

async function Productos() {
  const { getFinanceSettings } = await import("@/lib/finance");
  const [s, rows] = await Promise.all([
    getFinanceSettings(),
    db.select({ id: products.id, name: products.name, price: products.price, cost: products.cost, stock: products.stock, active: products.active, category: categories.name })
      .from(products).leftJoin(categories, eq(categories.id, products.categoryId)).orderBy(asc(categories.position), asc(products.name)),
  ]);
  const missing = rows.filter((p) => p.cost == null).length;
  const inventory = rows.reduce((a, p) => a + (p.cost ?? 0) * p.stock, 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><p className="text-xs font-bold uppercase text-gray-500">Productos sin costo</p><p className="mt-1 text-2xl font-black text-doshi-900">{missing}</p><p className="text-xs text-gray-500">Llénalos para ver la ganancia real</p></div>
        <div className="card p-5"><p className="text-xs font-bold uppercase text-gray-500">Inventario a costo</p><p className="mt-1 text-2xl font-black text-doshi-900">{formatCOP(inventory)}</p><p className="text-xs text-gray-500">Costo × unidades en stock</p></div>
        <div className="card p-5"><p className="text-xs font-bold uppercase text-gray-500">Comisión Wompi</p><p className="mt-1 text-2xl font-black text-doshi-900">{String(s.commissionPct).replace(".", ",")} % + {formatCOP(s.commissionFixed)}</p><p className="text-xs text-gray-500">+ {s.iva} % de IVA · por pedido</p></div>
      </div>
      <section className="card overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full min-w-[960px] text-sm">
          <thead className="bg-gray-50"><tr>
            <th className="th">Producto</th><th className="th">Tipo</th><th className="th text-right">Precio de venta</th><th className="th">Costo de compra</th>
            <th className="th text-right">Comisión Wompi*</th><th className="th text-right">Te llega</th><th className="th text-right">Ganancia por unidad</th><th className="th text-right">Margen</th><th className="th text-right">Stock</th>
          </tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((p) => {
              const fee = wompiFee(p.price, s), net = p.price - fee, gain = p.cost == null ? null : net - p.cost;
              return (
                <tr key={p.id} className={p.active ? "" : "opacity-60"}>
                  <td className="td font-bold">{p.name}</td>
                  <td className="td text-xs text-gray-500">{p.category ?? "Sin categoría"}</td>
                  <td className="td text-right">{formatCOP(p.price)}</td>
                  <td className="td">
                    <form action={updateProductCostAction} className="flex items-center gap-1.5">
                      <input type="hidden" name="id" value={p.id} />
                      <input name="cost" type="number" min={0} step={1} defaultValue={p.cost ?? ""} placeholder="Falta" aria-label={`Costo de ${p.name}`}
                        className={`input h-9 w-28 py-1 text-right ${p.cost == null ? "border-amber-300 bg-amber-50" : ""}`} />
                      <button className="btn-secondary h-9 px-2.5 py-1 text-xs">Guardar</button>
                    </form>
                  </td>
                  <td className="td text-right text-gray-500">{formatCOP(fee)}</td>
                  <td className="td text-right">{formatCOP(net)}</td>
                  <td className="td text-right font-bold">{gain == null ? <span className="text-amber-700">Falta costo</span> : signed(gain)}</td>
                  <td className="td text-right">{gain == null ? "—" : pct(gain / p.price)}</td>
                  <td className="td text-right">{p.stock}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
        <p className="px-5 pb-4 pt-2 text-xs text-gray-500">* Como si se vendiera solo en un pedido. Si el cliente compra varios, el valor fijo de Wompi se paga una sola vez. El costo de compra solo lo ves tú (no sale en la tienda). También lo puedes cambiar al editar el producto.</p>
      </section>
    </div>
  );
}

async function Gastos({ ym }: { ym: string }) {
  const r = await monthReport(ym);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between p-5 pb-2">
          <h2 className="text-lg font-black">Gastos de {monthLabel(ym).toLowerCase()}</h2>
          <p className="text-sm">Total: <b>{formatCOP(r.totals.expenses)}</b></p>
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
          <thead className="bg-gray-50"><tr><th className="th">Fecha</th><th className="th">Categoría</th><th className="th">Descripción</th><th className="th text-right">Valor</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {r.expenses.length ? r.expenses.map((e) => (
              <tr key={e.id}>
                <td className="td whitespace-nowrap text-xs">{new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" }).format(e.date)}</td>
                <td className="td text-xs">{e.category}</td>
                <td className="td">{e.description || <span className="text-gray-400">—</span>}</td>
                <td className="td text-right font-bold">{formatCOP(e.amount)}</td>
                <td className="td text-right">
                  <form action={deleteExpenseAction.bind(null, e.id)}>
                    <ConfirmButton message={`¿Eliminar el gasto de ${formatCOP(e.amount)}?`} className="btn-ghost px-2 py-1 text-xs text-red-600">Eliminar</ConfirmButton>
                  </form>
                </td>
              </tr>
            )) : <tr><td colSpan={5} className="td py-8 text-center text-gray-500">No hay gastos anotados en este mes.</td></tr>}
          </tbody>
        </table></div>
        {r.expensesByCategory.length > 0 && (
          <div className="border-t border-gray-100 p-5">
            <h3 className="mb-2 text-sm font-black">Por categoría</h3>
            <ul className="space-y-1.5 text-sm">
              {r.expensesByCategory.map(([c, v]) => (
                <li key={c} className="flex items-center gap-3">
                  <span className="w-56 shrink-0 truncate">{c}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-doshi-50"><span className="block h-full rounded-full bg-doshi-500" style={{ width: `${Math.max(3, (v / r.totals.expenses) * 100)}%` }} /></span>
                  <b className="w-28 text-right">{formatCOP(v)}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <div className="space-y-4">
        <ExpenseForm categories={EXPENSE_CATEGORIES} today={today} />
        <p className="text-xs text-gray-500">Anota aquí lo variable: empaques, publicidad, transporte, ferias… La compra de productos <b>no</b> va aquí: se descuenta sola con el costo de compra de cada producto cuando se vende (pestaña Costos). Los gastos que se repiten cada mes (hosting, base de datos) van en <Link href="/admin/finanzas?tab=ajustes" className="font-bold text-doshi-700">Ajustes → Gastos fijos</Link>.</p>
      </div>
    </div>
  );
}

async function Ajustes() {
  const { getFinanceSettings } = await import("@/lib/finance");
  return <SettingsForm s={await getFinanceSettings()} />;
}

/* ───────── Informes: el Excel de cada mes ───────── */
async function Informes() {
  const months = await allMonths();
  const years = [...new Set(months.map((m) => m.month.slice(0, 4)))];
  const cur = currentMonth();
  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-500">Descarga el informe de cualquier mes: resumen, pedidos, ventas por categoría y gastos, listo para abrir en Excel. Aparecen todos los meses desde el primero con ventas o gastos.</p>
      {years.map((y) => {
        const ms = months.filter((m) => m.month.startsWith(y));
        const tot = ms.reduce((a, m) => ({ orders: a.orders + m.orders, sales: a.sales + m.sales, result: a.result + m.result }), { orders: 0, sales: 0, result: 0 });
        return (
          <section key={y} className="card overflow-hidden">
            <div className="flex flex-wrap items-baseline justify-between gap-2 p-5 pb-2">
              <h2 className="text-lg font-black">{y}</h2>
              <p className="text-sm text-gray-500">{tot.orders} pedidos · ventas {formatCOP(tot.sales)} · resultado <b>{signed(tot.result)}</b></p>
            </div>
            <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
              <thead className="bg-gray-50"><tr><th className="th">Mes</th><th className="th text-right">Pedidos</th><th className="th text-right">Ventas</th><th className="th text-right">Resultado</th><th className="th text-right">Informe</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {ms.map((m) => (
                  <tr key={m.month}>
                    <td className="td font-bold">
                      <Link href={`/admin/finanzas?mes=${m.month}&tab=resumen`} className="hover:underline">{monthLabel(m.month)}</Link>
                      {m.month === cur && <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">en curso</span>}
                    </td>
                    <td className="td text-right">{m.orders}</td>
                    <td className="td text-right">{formatCOP(m.sales)}</td>
                    <td className="td text-right font-bold">{signed(m.result)}</td>
                    <td className="td text-right">
                      <a href={`/api/admin/finanzas/excel?mes=${m.month}`} className="btn-secondary !px-3 !py-1.5 text-xs" download>⬇ Excel</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </section>
        );
      })}
      <p className="text-xs text-gray-500">El mes en curso se actualiza cada vez que lo descargas. Los meses cerrados no cambian, salvo que edites pedidos o gastos de ese mes.</p>
    </div>
  );
}
