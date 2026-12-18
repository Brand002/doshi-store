import Link from "next/link";
import { and, count, desc, eq, ilike, or, type SQL , sql } from "drizzle-orm";
import { db, orders, orderStatusEnum, type OrderStatus } from "@/db";
import { formatCOP, formatDate, STATUS_LABEL } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { SearchIcon } from "@/components/icons";
import { quickStatusAction } from "@/app/actions/admin";
import { OrderMenu } from "./order-menu";

const NEXT: Partial<Record<OrderStatus, [OrderStatus, string]>> = {
  PAID: ["PREPARING", "Empezar a alistar"],
  PREPARING: ["SHIPPED", "Marcar enviado"],
  SHIPPED: ["DELIVERED", "Marcar entregado"],
};

export default async function AdminOrders({ searchParams }: { searchParams: { estado?: string; q?: string; eliminado?: string } }) {
  const estado = orderStatusEnum.enumValues.includes(searchParams.estado as OrderStatus) ? (searchParams.estado as OrderStatus) : undefined;
  const where: (SQL | undefined)[] = [estado ? eq(orders.status, estado) : undefined];
  if (searchParams.q) {
    const t = `%${searchParams.q}%`;
    where.push(or(ilike(orders.reference, t), ilike(orders.shipName, t), ilike(orders.shipEmail, t), ilike(orders.shipDocument, t), sql`${orders.userId} IN (SELECT id FROM users WHERE name ILIKE ${t})`));
  }
  const [rows, counts] = await Promise.all([
    db.query.orders.findMany({ where: and(...where), orderBy: desc(orders.createdAt), with: { items: true, user: { columns: { name: true } } }, limit: 200 }),
    db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status),
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const tabs: [string, string][] = [["", "Todos"], ...orderStatusEnum.enumValues.map((s) => [s, STATUS_LABEL[s]] as [string, string])];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black text-doshi-950">Pedidos</h1>
      {searchParams.eliminado && <p className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">Pedido eliminado ✔</p>}
      <div className="flex flex-wrap gap-2">
        {tabs.map(([s, l]) => (
          <Link key={s} href={s ? `/admin/pedidos?estado=${s}` : "/admin/pedidos"}
            className={`rounded-full px-3 py-1.5 text-sm font-bold ${(estado ?? "") === s ? "bg-doshi-700 text-white" : "bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-doshi-50"}`}>
            {l} {s && <span className="opacity-70">({n(s)})</span>}
          </Link>
        ))}
      </div>
      <form className="card flex gap-3 p-4">
        {estado && <input type="hidden" name="estado" value={estado} />}
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input name="q" defaultValue={searchParams.q} placeholder="Buscar por referencia, cliente, correo o documento…" className="input pl-9" />
        </div>
        <button className="btn-secondary">Buscar</button>
      </form>
      {/* Celular: tarjetas */}
      <div className="space-y-3 md:hidden">
        {rows.map((o) => {
          const next = NEXT[o.status];
          return (
            <div key={o.id} className="card space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/admin/pedidos/${o.id}`} className="font-bold text-doshi-700">{o.reference}</Link>
                  <p className="text-xs text-gray-500">{formatDate(o.createdAt)}</p>
                </div>
                <span className="font-black">{formatCOP(o.total)}</span>
              </div>
              <p className="text-sm">{o.shipName}{o.user && o.user.name.trim().toLowerCase() !== o.shipName.trim().toLowerCase() && <span className="text-xs text-gray-500"> (cuenta: {o.user.name})</span>} · <span className="text-gray-500">{o.shipCity}</span></p>
              <div className="text-xs text-gray-600">{o.items.map((i) => <div key={i.id}>{i.quantity} × {i.name}</div>)}</div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={o.status} />
                {o.wompiTransactionId?.startsWith("DEMO-") && <span className="badge bg-amber-100 text-amber-800">Pago de prueba</span>}
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                {next && (
                  <form action={quickStatusAction}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={next[0]} />
                    <button className="btn-primary whitespace-nowrap px-3 py-1.5 text-xs">{next[1]}</button>
                  </form>
                )}
                <OrderMenu id={o.id} reference={o.reference} status={o.status} />
              </div>
            </div>
          );
        })}
        {rows.length === 0 && <p className="card p-8 text-center text-gray-500">No hay pedidos.</p>}
      </div>

      {/* Computador: tabla */}
      <div className="card hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead className="bg-gray-50"><tr><th className="th">Pedido</th><th className="th">Cliente / destino</th><th className="th">Productos</th><th className="th">Estado</th><th className="th text-right">Total</th><th className="th text-right">Acciones</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((o) => {
              const next = NEXT[o.status];
              return (
                <tr key={o.id} className="align-top hover:bg-doshi-50/40">
                  <td className="td"><Link href={`/admin/pedidos/${o.id}`} className="font-bold text-doshi-700 hover:underline">{o.reference}</Link><div className="text-xs text-gray-500">{formatDate(o.createdAt)}</div></td>
                  <td className="td">{o.shipName}{o.user && o.user.name.trim().toLowerCase() !== o.shipName.trim().toLowerCase() && <div className="text-xs text-gray-500">Cuenta: {o.user.name}</div>}<div className="text-xs text-gray-500">{o.shipCity}, {o.shipDepartment}</div></td>
                  <td className="td text-xs text-gray-600">{o.items.map((i) => <div key={i.id}>{i.quantity} × {i.name}</div>)}</td>
                  <td className="td"><StatusBadge status={o.status} />{o.paymentMethod && <div className="mt-1 text-xs text-gray-500">{o.paymentMethod === "TRANSFER" ? "Transferencia" : o.paymentMethod}</div>}
                    {o.wompiTransactionId?.startsWith("DEMO-") && <span className="badge mt-1 bg-amber-100 text-amber-800">Pago de prueba</span>}</td>
                  <td className="td text-right font-bold">{formatCOP(o.total)}</td>
                  <td className="td">
                    <div className="flex items-center justify-end gap-2">
                      {next && (
                        <form action={quickStatusAction}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={next[0]} />
                          <button className="btn-primary whitespace-nowrap px-3 py-1.5 text-xs">{next[1]}</button>
                        </form>
                      )}
                      <OrderMenu id={o.id} reference={o.reference} status={o.status} />
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={6} className="td py-10 text-center text-gray-500">No hay pedidos.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
