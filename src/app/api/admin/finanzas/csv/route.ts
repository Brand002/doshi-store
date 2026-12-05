import { getCurrentUser } from "@/lib/auth";
import { currentMonth, monthReport } from "@/lib/finance";

export const dynamic = "force-dynamic";

/** GET /api/admin/finanzas/csv?mes=AAAA-MM → pedidos pagados y gastos del mes en CSV (se abre en Excel). */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return new Response("No autorizado", { status: 401 });
  const mes = new URL(req.url).searchParams.get("mes") ?? "";
  const ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? mes : currentMonth();
  const r = await monthReport(ym);
  // Celdas seguras para Excel: comillas escapadas y sin fórmulas inyectadas (=, +, -, @)
  const c = (v: unknown) => { let s = String(v ?? ""); if (typeof v !== "number" && /^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const d = (x: Date) => new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" }).format(x);
  const lines = [
    ["PEDIDOS PAGADOS"],
    ["Pedido", "Pagado", "Cliente", "Pagó el cliente", "Comisión Wompi + IVA", "Te llegó", "Costo productos", "Envío real", "Empaque", "Ganancia", "Prueba"],
    ...r.orders.map((o) => [o.reference, d(o.paidAt), o.customer, o.total, o.fee, o.net, o.productCost, o.shippingReal, o.packaging, o.profit, o.test ? "sí" : ""]),
    [],
    ["GASTOS"],
    ["Fecha", "Categoría", "Descripción", "Valor"],
    ...r.expenses.map((e) => [d(e.date), e.category, e.description, e.amount]),
    [],
    ["RESUMEN"],
    ["Ventas", r.totals.sales], ["Comisión Wompi", r.totals.fees], ["Te llegó", r.totals.net], ["Costo productos", r.totals.productCost],
    ["Envíos y empaques", r.totals.shipping], ["Ganancia de las ventas", r.totals.profit], ["Otros gastos", r.totals.expenses], ["Gastos fijos", r.totals.fixed], ["Resultado del mes", r.result],
  ];
  const csv = "﻿" + lines.map((l) => l.map(c).join(";")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="finanzas-${ym}.csv"`, "Cache-Control": "private, no-store" } });
}
