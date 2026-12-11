import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";
import { currentMonth, fixedFor, monthReport } from "@/lib/finance";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/* GET /api/admin/finanzas/excel?mes=AAAA-MM → informe del mes en Excel, con formato:
   Resumen (cómo se llega al resultado), Pedidos, Por categoría y Gastos. */

const PURPLE = "FF5B21B6", PURPLE_DARK = "FF3B0F80", LAVENDER = "FFF3EEFF", LAVENDER_2 = "FFE9DFFF";
const GREEN = "FF047857", RED = "FFB91C1C", GRAY = "FF6B7280";
const COP = '"$"#,##0;[Red]-"$"#,##0;"$"0';
const METHOD: Record<string, string> = { MANUAL: "Confirmado a mano", TRANSFER: "Transferencia", CARD: "Tarjeta", PSE: "PSE", NEQUI: "Nequi", BANCOLOMBIA_QR: "QR Bancolombia", BANCOLOMBIA_TRANSFER: "Botón Bancolombia" };

const bogota = (d: Date) => new Date(d.getTime() - 5 * 3600_000); // Excel no maneja zonas horarias: se guarda la hora de Colombia
const monthName = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
};

function title(ws: ExcelJS.Worksheet, text: string, sub: string, cols: number) {
  ws.mergeCells(1, 1, 1, cols);
  const t = ws.getCell(1, 1);
  t.value = text;
  t.font = { name: "Arial", size: 16, bold: true, color: { argb: PURPLE_DARK } };
  ws.getRow(1).height = 26;
  ws.mergeCells(2, 1, 2, cols);
  const s = ws.getCell(2, 1);
  s.value = sub;
  s.font = { name: "Arial", size: 9, italic: true, color: { argb: GRAY } };
}

function header(row: ExcelJS.Row) {
  row.height = 22;
  row.eachCell((c) => {
    c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PURPLE } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });
}

function zebra(row: ExcelJS.Row, i: number) {
  row.eachCell({ includeEmpty: true }, (c) => {
    c.font = { name: "Arial", size: 10, ...(c.font ?? {}) };
    if (i % 2) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LAVENDER } };
  });
}

function totalRow(row: ExcelJS.Row) {
  row.eachCell({ includeEmpty: true }, (c) => {
    c.font = { name: "Arial", bold: true, ...(c.font?.color ? { color: c.font.color } : {}) };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LAVENDER_2 } };
    c.border = { top: { style: "medium", color: { argb: PURPLE } } };
  });
}

/** Verde si es positivo, rojo si es negativo (ganancias y resultados) */
function signColor(ws: ExcelJS.Worksheet, ref: string) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      { type: "cellIs", operator: "greaterThan", formulae: ["0"], priority: 1, style: { font: { color: { argb: GREEN }, bold: true } } },
      { type: "cellIs", operator: "lessThan", formulae: ["0"], priority: 2, style: { font: { color: { argb: RED }, bold: true } } },
    ],
  });
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return new Response("No autorizado", { status: 401 });
  const mes = new URL(req.url).searchParams.get("mes") ?? "";
  const ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? mes : currentMonth();
  const r = await monthReport(ym);
  const t = r.totals;
  const mn = monthName(ym);
  const generated = new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date());
  const sub = `Generado el ${generated} · Valores en pesos colombianos (COP)`;

  const wb = new ExcelJS.Workbook();
  wb.creator = "Doshi Store";
  wb.created = new Date();

  /* ───── 1. Resumen ───── */
  const ws = wb.addWorksheet("Resumen", { views: [{ showGridLines: false }] });
  ws.columns = [{ width: 42 }, { width: 18 }, { width: 70 }];
  title(ws, `Doshi Store · Finanzas de ${mn}`, sub, 3);
  ws.getRow(4).values = ["Concepto", "Valor", "¿Qué significa?"];
  header(ws.getRow(4));
  const lines: [string, number, string, "plus" | "minus" | "sub" | "total" | "count"][] = [
    ["Pedidos pagados", t.orders, "Pedidos con el pago aprobado en el mes", "count"],
    ["Ventas", t.sales, "Lo que pagaron los clientes (productos + envío − descuentos)", "plus"],
    ["− Comisiones de pago", -t.fees, "Lo que cobra la pasarela (Wompi). Las transferencias no tienen comisión", "minus"],
    ["= Te llegó", t.net, "Dinero que realmente recibiste", "sub"],
    ["− Costo de los productos", -t.productCost, "Lo que te costó comprar/fabricar lo que vendiste", "minus"],
    ["− Envíos y empaques", -t.shipping, "Costo real de las guías + empaques", "minus"],
    ["= Ganancia de las ventas", t.profit, "Lo que te dejaron los pedidos después de sus costos", "sub"],
    ["− Otros gastos del mes", -t.expenses, "Gastos registrados en Finanzas → Gastos (publicidad, insumos…)", "minus"],
    ["− Gastos fijos del mes", -t.fixed, "Hosting, dominio, plataformas… (Finanzas → Ajustes)", "minus"],
    ["= RESULTADO DEL MES", r.result, "Positivo = ganaste · Negativo = perdiste", "total"],
  ];
  for (const [i, [label, value, help, kind]] of lines.entries()) {
    const row = ws.addRow([label, value, help]);
    row.height = kind === "total" ? 26 : 19;
    row.getCell(1).font = { name: "Arial", size: kind === "total" ? 12 : 10, bold: kind !== "minus" && kind !== "count" ? true : false, color: { argb: kind === "minus" ? GRAY : "FF111827" } };
    row.getCell(2).numFmt = kind === "count" ? "0" : COP;
    row.getCell(2).font = { name: "Arial", size: kind === "total" ? 13 : 10, bold: kind === "sub" || kind === "total" };
    row.getCell(3).font = { name: "Arial", size: 9, color: { argb: GRAY } };
    row.getCell(3).alignment = { wrapText: true, vertical: "middle" };
    row.getCell(1).alignment = { vertical: "middle", indent: kind === "minus" ? 1 : 0 };
    row.getCell(2).alignment = { vertical: "middle" };
    if (kind === "sub" || kind === "total") row.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: kind === "total" ? LAVENDER_2 : LAVENDER } }; c.border = { top: { style: kind === "total" ? "medium" : "thin", color: { argb: PURPLE } } }; });
    void i;
  }
  signColor(ws, "B11"); // ganancia de las ventas
  signColor(ws, "B14"); // resultado del mes
  ws.addRow([]);
  const extra: [string, string | number, string][] = [
    ["Ganancia promedio por pedido", Math.round(r.avgProfit), "Ganancia de las ventas ÷ pedidos pagados"],
    ["Pedidos al mes para cubrir los gastos fijos", r.breakEven ?? "—", r.breakEven ? `Con la ganancia promedio actual necesitas unos ${r.breakEven} pedidos para no perder` : "Aún no hay ganancia promedio para calcularlo"],
  ];
  for (const [a, b, c] of extra) {
    const row = ws.addRow([a, b, c]);
    row.getCell(1).font = { name: "Arial", size: 10, bold: true };
    row.getCell(2).numFmt = a.startsWith("Ganancia") ? COP : "0";
    row.getCell(2).font = { name: "Arial", size: 10 };
    row.getCell(3).font = { name: "Arial", size: 9, color: { argb: GRAY } };
  }
  const notes: string[] = [];
  if (t.missingCost) notes.push(`⚠ ${t.missingCost} pedido(s) tienen productos sin “Costo de compra”: su ganancia sale más alta de lo real. Llénalo en Productos.`);
  if (t.tests) notes.push(`🧪 ${t.tests} pedido(s) son de prueba (pago simulado) y están incluidos en los totales.`);
  if (notes.length) { ws.addRow([]); for (const n of notes) { const row = ws.addRow([n]); ws.mergeCells(row.number, 1, row.number, 3); row.getCell(1).font = { name: "Arial", size: 10, color: { argb: "FF92400E" } }; row.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } }; } }

  /* ───── 2. Pedidos ───── */
  const wp = wb.addWorksheet("Pedidos", { views: [{ state: "frozen", ySplit: 4, showGridLines: false }] });
  wp.columns = [
    { width: 17 }, { width: 27 }, { width: 24 }, { width: 15 }, { width: 15 }, { width: 13 }, { width: 14 },
    { width: 15 }, { width: 13 }, { width: 11 }, { width: 14 }, { width: 30 },
  ];
  title(wp, `Pedidos pagados · ${mn}`, sub, 12);
  wp.getRow(4).values = ["Fecha de pago", "Pedido", "Cliente", "Medio de pago", "Pagó el cliente", "Comisión", "Te llegó", "Costo productos", "Envío real", "Empaque", "Ganancia", "Nota"];
  header(wp.getRow(4));
  const first = 5;
  for (const [i, o] of r.orders.entries()) {
    const note = [o.test ? "Prueba (pago simulado)" : "", o.missingCost ? "Falta el costo de algún producto" : ""].filter(Boolean).join(" · ");
    const row = wp.addRow([bogota(o.paidAt), o.reference, o.customer, METHOD[o.method ?? ""] ?? (o.method ? "Wompi" : "—"), o.total, o.fee, o.net, o.productCost, o.shippingReal, o.packaging, o.profit, note]);
    row.getCell(1).numFmt = "dd/mm/yyyy hh:mm";
    for (let c = 5; c <= 11; c++) row.getCell(c).numFmt = COP;
    zebra(row, i);
    row.getCell(12).font = { name: "Arial", size: 9, color: { argb: "FF92400E" } };
  }
  const last = first + r.orders.length - 1;
  if (r.orders.length) {
    const tr = wp.addRow(["TOTAL", `${r.orders.length} pedido(s)`]);
    // Fórmulas SUM (si cambias un valor, el total se actualiza) con el resultado ya calculado para que se vea al abrir
    const keys = ["total", "fee", "net", "productCost", "shippingReal", "packaging", "profit"] as const;
    for (let c = 5; c <= 11; c++) {
      const col = String.fromCharCode(64 + c);
      const result = r.orders.reduce((a, o) => a + o[keys[c - 5]], 0);
      tr.getCell(c).value = { formula: `SUM(${col}${first}:${col}${last})`, result } as ExcelJS.CellFormulaValue;
      tr.getCell(c).numFmt = COP;
    }
    totalRow(tr);
    signColor(wp, `K${first}:K${tr.number}`);
    wp.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: 12 } };
  } else {
    const row = wp.addRow(["No hubo pedidos pagados este mes."]);
    row.getCell(1).font = { name: "Arial", italic: true, color: { argb: GRAY } };
  }

  /* ───── 3. Por categoría ───── */
  const wc = wb.addWorksheet("Por categoría", { views: [{ state: "frozen", ySplit: 4, showGridLines: false }] });
  wc.columns = [{ width: 24 }, { width: 11 }, { width: 16 }, { width: 14 }, { width: 16 }, { width: 16 }, { width: 13 }];
  title(wc, `Ventas por categoría · ${mn}`, "Solo productos (sin envío). La comisión se reparte según lo que pesa cada producto en el pedido.", 7);
  wc.getRow(4).values = ["Categoría", "Unidades", "Ventas", "Comisión", "Costo", "Ganancia", "% de las ventas"];
  header(wc.getRow(4));
  const totalSales = r.categories.reduce((a, c) => a + c.sales, 0) || 1;
  for (const [i, c] of r.categories.entries()) {
    const row = wc.addRow([c.name, c.units, c.sales, c.fee, c.cost, c.profit, c.sales / totalSales]);
    [3, 4, 5, 6].forEach((k) => (row.getCell(k).numFmt = COP));
    row.getCell(7).numFmt = "0.0%";
    zebra(row, i);
  }
  if (r.categories.length) {
    const a = 5, b = 4 + r.categories.length;
    const sumOf = (k: "units" | "sales" | "fee" | "cost" | "profit") => r.categories.reduce((x, c) => x + c[k], 0);
    const tr = wc.addRow(["TOTAL", { formula: `SUM(B${a}:B${b})`, result: sumOf("units") }, { formula: `SUM(C${a}:C${b})`, result: sumOf("sales") }, { formula: `SUM(D${a}:D${b})`, result: sumOf("fee") }, { formula: `SUM(E${a}:E${b})`, result: sumOf("cost") }, { formula: `SUM(F${a}:F${b})`, result: sumOf("profit") }, 1]);
    [3, 4, 5, 6].forEach((k) => (tr.getCell(k).numFmt = COP));
    tr.getCell(7).numFmt = "0.0%";
    totalRow(tr);
    signColor(wc, `F${a}:F${tr.number}`);
  }

  /* ───── 4. Gastos ───── */
  const wg = wb.addWorksheet("Gastos", { views: [{ showGridLines: false }] });
  wg.columns = [{ width: 14 }, { width: 22 }, { width: 46 }, { width: 16 }];
  title(wg, `Gastos · ${mn}`, sub, 4);
  wg.getRow(4).values = ["Fecha", "Categoría", "Descripción", "Valor"];
  header(wg.getRow(4));
  for (const [i, e] of r.expenses.entries()) {
    const row = wg.addRow([bogota(e.date), e.category, e.description || "—", e.amount]);
    row.getCell(1).numFmt = "dd/mm/yyyy";
    row.getCell(4).numFmt = COP;
    zebra(row, i);
  }
  if (r.expenses.length) {
    const tr = wg.addRow(["TOTAL", "", "", { formula: `SUM(D5:D${4 + r.expenses.length})`, result: t.expenses }]);
    tr.getCell(4).numFmt = COP;
    totalRow(tr);
  } else wg.addRow(["Sin gastos registrados este mes."]).getCell(1).font = { name: "Arial", italic: true, color: { argb: GRAY } };

  const section = (text: string) => {
    wg.addRow([]);
    const row = wg.addRow([text]);
    row.getCell(1).font = { name: "Arial", size: 12, bold: true, color: { argb: PURPLE_DARK } };
  };
  if (r.expensesByCategory.length) {
    section("Gastos por categoría");
    const h = wg.addRow(["Categoría", "", "", "Total"]); header(h);
    for (const [i, [k, v]] of r.expensesByCategory.entries()) { const row = wg.addRow([k, "", "", v]); row.getCell(4).numFmt = COP; zebra(row, i); }
  }
  section("Gastos fijos del mes");
  const fixedThisMonth = fixedFor(ym, r.settings);
  if (fixedThisMonth > 0 && r.settings.fixedCosts.length) {
    const h = wg.addRow(["Concepto", "", "", "Valor mensual"]); header(h);
    for (const [i, f] of r.settings.fixedCosts.entries()) { const row = wg.addRow([f.name, "", "", f.amount]); row.getCell(4).numFmt = COP; zebra(row, i); }
    const tr = wg.addRow(["TOTAL", "", "", fixedThisMonth]); tr.getCell(4).numFmt = COP; totalRow(tr);
  } else {
    const row = wg.addRow([r.settings.fixedSince && ym < r.settings.fixedSince ? `Los gastos fijos empiezan a contar desde ${r.settings.fixedSince}.` : "No hay gastos fijos configurados (Finanzas → Ajustes)."]);
    row.getCell(1).font = { name: "Arial", italic: true, color: { argb: GRAY } };
  }

  // Impresión: horizontal y ajustado al ancho de la hoja
  for (const sh of [ws, wp, wc, wg]) sh.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };

  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Doshi-Finanzas-${ym}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
