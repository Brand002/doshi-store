import "server-only";
import { and, asc, eq, gte, inArray, isNotNull, lt, sql } from "drizzle-orm";
import { db, categories, expenses, orderItems, orders, products, settings } from "@/db";

/* Finanzas del panel: ventas pagadas, comisión de Wompi, costo de productos, gastos y ganancia. */

export type FixedCost = { name: string; amount: number }; // COP al mes
export type FinanceSettings = {
  commissionPct: number; // % Wompi (2.65)
  commissionFixed: number; // COP por transacción (700)
  iva: number; // % IVA sobre la comisión (19)
  shippingRealCost: number; // lo que te cobra la transportadora por pedido
  packagingCost: number; // empaque por pedido
  fixedCosts: FixedCost[];
  fixedSince: string; // "AAAA-MM": desde qué mes se pagan los gastos fijos (antes la tienda usa planes gratis)
};

// Valores por defecto (tarifas consultadas en diciembre de 2026; TRM $3.495,77)
export const FINANCE_DEFAULTS: FinanceSettings = {
  commissionPct: 2.65,
  commissionFixed: 700,
  iva: 19,
  shippingRealCost: 12000,
  packagingCost: 1500,
  fixedCosts: [
    { name: "Render Starter (tienda)", amount: 24470 },
    { name: "Render Postgres + almacenamiento", amount: 22024 },
    { name: "Dominio .co (anual ÷ 12)", amount: 690 },
    { name: "Matrícula mercantil (anual ÷ 12)", amount: 10294 },
  ],
  fixedSince: "2027-01",
};

export const EXPENSE_CATEGORIES = [
  "Empaques y bolsas", "Envíos / transportadora", "Publicidad y redes",
  "Hosting y servicios web", "Trámites (DIAN, Cámara de Comercio)", "Transporte y gasolina", "Materiales e insumos",
  "Ferias y eventos", "Fotos y diseño", "Comisiones bancarias", "Devoluciones y cambios", "Otros",
] as const;

const KEY = "finance";

export async function getFinanceSettings(): Promise<FinanceSettings> {
  const [row] = await db.select().from(settings).where(eq(settings.key, KEY)).catch(() => []);
  const v = (row?.value ?? {}) as Partial<FinanceSettings>;
  return { ...FINANCE_DEFAULTS, ...v, fixedCosts: Array.isArray(v.fixedCosts) ? v.fixedCosts : FINANCE_DEFAULTS.fixedCosts };
}

/** Gastos fijos de un mes (0 antes del mes en que empiezas a pagarlos). */
export function fixedFor(ym: string, s: FinanceSettings) {
  return ym >= (s.fixedSince || "0000-00") ? s.fixedCosts.reduce((a, f) => a + f.amount, 0) : 0;
}

export async function saveFinanceSettings(value: FinanceSettings) {
  await db.insert(settings).values({ key: KEY, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/** Comisión de Wompi con IVA para un pago (una por pedido). */
export const wompiFee = (total: number, s: FinanceSettings) =>
  total > 0 ? Math.round((total * (s.commissionPct / 100) + s.commissionFixed) * (1 + s.iva / 100)) : 0;

/** Mes "AAAA-MM" en hora de Colombia → rango [inicio, fin) */
export function monthRange(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1, 5)); // 00:00 en Bogotá (UTC-5)
  const end = new Date(Date.UTC(y, m, 1, 5));
  return { start, end };
}
export const currentMonth = () => {
  const d = new Date(Date.now() - 5 * 3600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
export const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
export const monthLabel = (ym: string) =>
  new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthRange(ym).start).replace(/^./, (c) => c.toUpperCase());

const PAID = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"] as const;

export type OrderFinance = {
  id: string; reference: string; paidAt: Date; customer: string; test: boolean;
  total: number; shippingCharged: number; discount: number; fee: number; net: number;
  productCost: number; missingCost: boolean; shippingReal: number; packaging: number; profit: number;
  method: string | null; // medio de pago (TRANSFER, CARD, PSE…)
};

/** Pedidos pagados en el rango, con la ganancia de cada uno. */
export async function paidOrders(start: Date, end: Date, s: FinanceSettings) {
  const os = await db.select().from(orders)
    .where(and(inArray(orders.status, [...PAID]), isNotNull(orders.paidAt), gte(orders.paidAt, start), lt(orders.paidAt, end)))
    .orderBy(asc(orders.paidAt));
  if (!os.length) return { orders: [] as OrderFinance[], items: [] as ItemRow[] };
  const items = await db.select({
    orderId: orderItems.orderId, productId: orderItems.productId, name: orderItems.name, price: orderItems.price, quantity: orderItems.quantity,
    unitCost: orderItems.unitCost, currentCost: products.cost, category: categories.name,
  }).from(orderItems)
    .leftJoin(products, eq(products.id, orderItems.productId))
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(inArray(orderItems.orderId, os.map((o) => o.id)));

  const rows: OrderFinance[] = os.map((o) => {
    const its = items.filter((i) => i.orderId === o.id);
    let productCost = 0, missingCost = false;
    for (const i of its) {
      const c = i.unitCost ?? i.currentCost;
      if (c == null) missingCost = true; else productCost += c * i.quantity;
    }
    // Solo los pagos por Wompi tienen comisión; transferencias y pagos confirmados a mano no
    const fee = o.paymentMethod === "TRANSFER" || o.paymentMethod === "MANUAL" ? 0 : wompiFee(o.total, s);
    const net = o.total - fee;
    // Costo real del envío: el de la guía de Envíoclick si existe (no las de prueba); si no, el estimado de los ajustes
    const shipReal = o.ecCost != null && !o.ecSandbox ? o.ecCost : s.shippingRealCost;
    const profit = net - productCost - shipReal - s.packagingCost;
    return {
      id: o.id, reference: o.reference, paidAt: o.paidAt!, customer: o.shipName, test: Boolean(o.wompiTransactionId?.startsWith("DEMO-")),
      total: o.total, shippingCharged: o.shippingCost, discount: o.discount, fee, net,
      method: o.paymentMethod, productCost, missingCost, shippingReal: shipReal, packaging: s.packagingCost, profit,
    };
  });
  return { orders: rows, items: items as ItemRow[] };
}
type ItemRow = { orderId: string; productId: string | null; name: string; price: number; quantity: number; unitCost: number | null; currentCost: number | null; category: string | null };

const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((t, x) => t + f(x), 0);

/** Todo lo del mes: ventas, gastos, por categoría y punto de equilibrio. */
export async function monthReport(ym: string) {
  const s = await getFinanceSettings();
  const { start, end } = monthRange(ym);
  const [{ orders: os, items }, exps] = await Promise.all([
    paidOrders(start, end, s),
    db.select().from(expenses).where(and(gte(expenses.date, start), lt(expenses.date, end))).orderBy(asc(expenses.date)),
  ]);
  const totals = {
    orders: os.length,
    sales: sum(os, (o) => o.total),
    fees: sum(os, (o) => o.fee),
    net: sum(os, (o) => o.net),
    productCost: sum(os, (o) => o.productCost),
    shipping: sum(os, (o) => o.shippingReal + o.packaging),
    profit: sum(os, (o) => o.profit),
    expenses: sum(exps, (e) => e.amount),
    fixed: fixedFor(ym, s),
    fixedMonthly: sum(s.fixedCosts, (f) => f.amount),
    missingCost: os.filter((o) => o.missingCost).length,
    tests: os.filter((o) => o.test).length,
  };
  const result = totals.profit - totals.expenses - totals.fixed;
  const avgProfit = totals.orders ? totals.profit / totals.orders : 0;
  const breakEven = avgProfit > 0 ? Math.ceil(totals.fixedMonthly / avgProfit) : null;

  // Por categoría (la comisión se reparte según lo que pesa cada producto en el pedido)
  const byCat = new Map<string, { units: number; sales: number; cost: number; fee: number }>();
  for (const i of items) {
    const o = os.find((x) => x.id === i.orderId);
    if (!o) continue;
    const line = i.price * i.quantity;
    const subtotal = sum(items.filter((x) => x.orderId === i.orderId), (x) => x.price * x.quantity) || 1;
    const k = i.category ?? "Sin categoría";
    const cur = byCat.get(k) ?? { units: 0, sales: 0, cost: 0, fee: 0 };
    cur.units += i.quantity;
    cur.sales += line;
    cur.cost += (i.unitCost ?? i.currentCost ?? 0) * i.quantity;
    cur.fee += Math.round(o.fee * (line / subtotal));
    byCat.set(k, cur);
  }
  const categoriesRows = [...byCat.entries()].map(([name, v]) => ({ name, ...v, profit: v.sales - v.fee - v.cost })).sort((a, b) => b.sales - a.sales);

  const expByCat = new Map<string, number>();
  for (const e of exps) expByCat.set(e.category, (expByCat.get(e.category) ?? 0) + e.amount);

  return { settings: s, orders: os, expenses: exps, totals, result, avgProfit, breakEven, categories: categoriesRows, expensesByCategory: [...expByCat.entries()].sort((a, b) => b[1] - a[1]) };
}

/** Últimos meses (para la tabla de evolución). */
/** Primer mes con movimiento (pedido pagado o gasto registrado), en hora de Colombia; null si aún no hay nada */
export async function firstActivityMonth() {
  const [o] = await db.select({ d: sql<Date | null>`min(${orders.paidAt})` }).from(orders).where(inArray(orders.status, [...PAID]));
  const [e] = await db.select({ d: sql<Date | null>`min(${expenses.date})` }).from(expenses);
  const ds = [o?.d, e?.d].filter(Boolean).map((d) => new Date(d as Date));
  if (!ds.length) return null;
  const d = new Date(Math.min(...ds.map((x) => x.getTime())) - 5 * 3600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Todos los meses desde el primero con movimiento hasta el actual (máx. 5 años), con sus números */
export async function allMonths() {
  const cur = currentMonth();
  const first = (await firstActivityMonth()) ?? cur;
  const [fy, fm] = first.split("-").map(Number), [cy, cm] = cur.split("-").map(Number);
  const n = Math.min(60, Math.max(1, (cy - fy) * 12 + (cm - fm) + 1));
  return (await lastMonths(cur, n)).reverse(); // el más reciente primero
}

export async function lastMonths(ym: string, n = 6) {
  const s = await getFinanceSettings();
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const m = shiftMonth(ym, -i);
    const { start, end } = monthRange(m);
    const [{ orders: os }, exps] = await Promise.all([
      paidOrders(start, end, s),
      db.select({ amount: expenses.amount }).from(expenses).where(and(gte(expenses.date, start), lt(expenses.date, end))),
    ]);
    const profit = sum(os, (o) => o.profit), spent = sum(exps, (e) => e.amount), fixed = fixedFor(m, s);
    out.push({ month: m, orders: os.length, sales: sum(os, (o) => o.total), profit, expenses: spent, fixed, result: profit - spent - fixed });
  }
  return out;
}
