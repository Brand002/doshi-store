import { count, desc, eq, ilike, or, sum, inArray, and } from "drizzle-orm";
import { db, orders, users } from "@/db";
import { formatCOP, formatDate } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";
import { setRoleAction, toggleUserDisabledAction } from "@/app/actions/admin";
import { ConfirmButton } from "../confirm-button";
import { SearchIcon } from "@/components/icons";

export default async function AdminCustomers({ searchParams }: { searchParams: { q?: string } }) {
  const me = await getCurrentUser();
  const t = searchParams.q ? `%${searchParams.q}%` : null;
  const rows = await db.select({
    id: users.id, name: users.name, email: users.email, phone: users.phone, city: users.city, role: users.role, disabled: users.disabled, createdAt: users.createdAt,
    orders: count(orders.id), spent: sum(orders.total),
  }).from(users)
    .leftJoin(orders, and(eq(orders.userId, users.id), inArray(orders.status, ["PAID", "PREPARING", "SHIPPED", "DELIVERED"])))
    .where(t ? or(ilike(users.name, t), ilike(users.email, t), ilike(users.documentNumber, t)) : undefined)
    .groupBy(users.id).orderBy(desc(users.createdAt));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black text-doshi-950">Clientes</h1>
      <form className="card flex gap-3 p-4">
        <div className="relative flex-1"><SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input name="q" defaultValue={searchParams.q} placeholder="Buscar por nombre, correo o documento…" className="input pl-9" /></div>
        <button className="btn-secondary">Buscar</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50"><tr><th className="th">Cliente</th><th className="th">Contacto</th><th className="th">Registro</th><th className="th text-right">Pedidos pagados</th><th className="th text-right">Total comprado</th><th className="th">Rol</th><th className="th">Cuenta</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((u) => (
              <tr key={u.id} className={u.disabled ? "bg-gray-50 text-gray-400" : ""}>
                <td className="td font-bold">{u.name}{u.id === me?.id && <span className="ml-1 text-xs font-normal text-doshi-600">(tú)</span>}</td>
                <td className="td">{u.email}<div className="text-xs text-gray-500">{u.phone} {u.city && `· ${u.city}`}</div></td>
                <td className="td text-gray-500">{formatDate(u.createdAt)}</td>
                <td className="td text-right">{u.orders}</td>
                <td className="td text-right font-bold">{formatCOP(Number(u.spent ?? 0))}</td>
                <td className="td">
                  <form action={setRoleAction} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <select name="role" defaultValue={u.role} disabled={u.id === me?.id} className="input w-auto py-1.5 text-xs">
                      <option value="CUSTOMER">Cliente</option><option value="ADMIN">Admin</option>
                    </select>
                    {u.id !== me?.id && <button className="btn-ghost px-2 py-1 text-xs">Guardar</button>}
                  </form>
                </td>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${u.disabled ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"}`}>{u.disabled ? "Inhabilitada" : "Activa"}</span>
                    {u.id !== me?.id && (
                      <form action={toggleUserDisabledAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="disabled" value={u.disabled ? "false" : "true"} />
                        {u.disabled ? (
                          <button className="btn-secondary whitespace-nowrap px-3 py-1 text-xs">Habilitar</button>
                        ) : (
                          <ConfirmButton message={`¿Inhabilitar la cuenta de ${u.name}? No podrá iniciar sesión ni comprar hasta que la habilites de nuevo. Sus pedidos se conservan.`} className="btn-danger whitespace-nowrap px-3 py-1 text-xs">Inhabilitar</ConfirmButton>
                        )}
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
