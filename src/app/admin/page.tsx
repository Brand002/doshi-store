import Link from "next/link";
import { count, desc, eq, inArray, sql, sum } from "drizzle-orm";
import { db, orders, products, users } from "@/db";
import { formatCOP, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { AdminAppPanel } from "@/components/admin-app";
import { Suspense } from "react";
import { VisitsSection } from "./visits-section";

export default async function AdminHome({ searchParams }: { searchParams: { rango?: string } }) {
  const days = searchParams.rango === "30" ? 30 : 7;
  const paidStatuses = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"] as const;
  const [[sales], [toPrepare], [shipped], [lowStock], [customers], recent] = await Promise.all([
    db.select({ total: sum(orders.total), n: count() }).from(orders).where(inArray(orders.status, [...paidStatuses])),
    db.select({ n: count() }).from(orders).where(inArray(orders.status, ["PAID", "PREPARING"])),
    db.select({ n: count() }).from(orders).where(eq(orders.status, "SHIPPED")),
    db.select({ n: count() }).from(products).where(sql`${products.stock} <= 5 AND ${products.active}`),
    db.select({ n: count() }).from(users).where(eq(users.role, "CUSTOMER")),
    db.query.orders.findMany({ orderBy: desc(orders.createdAt), limit: 8 }),
  ]);

  const cards = [
    { label: "Ventas pagadas", value: formatCOP(Number(sales.total ?? 0)), sub: `${sales.n} pedidos · ver finanzas`, href: "/admin/finanzas" },
    { label: "Por alistar", value: toPrepare.n, sub: "Pagados o alistando", href: "/admin/pedidos?estado=PAID" },
    { label: "En camino", value: shipped.n, sub: "Enviados", href: "/admin/pedidos?estado=SHIPPED" },
    { label: "Stock bajo", value: lowStock.n, sub: "≤ 5 unidades", href: "/admin/productos?stock=bajo" },
    { label: "Clientes", value: customers.n, sub: "registrados", href: "/admin/clientes" },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-black text-doshi-950">Resumen</h1>
      <AdminAppPanel />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {cards.map((c) => {
          const inner = (
            <div className="card h-full p-5 transition hover:shadow-md">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{c.label}</p>
              <p className="mt-2 text-2xl font-black text-doshi-900">{c.value}</p>
              <p className="text-xs text-gray-500">{c.sub}</p>
            </div>
          );
          return c.href ? <Link key={c.label} href={c.href}>{inner}</Link> : <div key={c.label}>{inner}</div>;
        })}
      </div>
      <Suspense fallback={<div className="card p-6 text-sm text-gray-500">Cargando estadísticas…</div>}>
        <VisitsSection days={days} />
      </Suspense>
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between p-5"><h2 className="text-lg font-black">Pedidos recientes</h2><Link href="/admin/pedidos" className="text-sm font-bold text-doshi-700">Ver todos →</Link></div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50"><tr><th className="th">Referencia</th><th className="th">Cliente</th><th className="th">Fecha</th><th className="th">Estado</th><th className="th text-right">Total</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {recent.map((o) => (
                <tr key={o.id} className="hover:bg-doshi-50/50">
                  <td className="td font-bold"><Link href={`/admin/pedidos/${o.id}`} className="text-doshi-700 hover:underline">{o.reference}</Link></td>
                  <td className="td">{o.shipName}<div className="text-xs text-gray-500">{o.shipCity}</div></td>
                  <td className="td text-gray-500">{formatDate(o.createdAt)}</td>
                  <td className="td"><StatusBadge status={o.status} /></td>
                  <td className="td text-right font-bold">{formatCOP(o.total)}</td>
                </tr>
              ))}
              {recent.length === 0 && <tr><td colSpan={5} className="td py-10 text-center text-gray-500">Aún no hay pedidos.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
