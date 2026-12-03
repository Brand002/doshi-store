import { SITE } from "@/lib/site";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { requireUser } from "@/lib/auth";
import { formatCOP, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { PayAgainButton } from "@/components/pay-again-button";
import { ProfileForm, PasswordForm } from "./forms";
import { ThemeSelector } from "@/components/theme-selector";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mi cuenta" };

export default async function AccountPage() {
  const user = await requireUser("/cuenta");
  const myOrders = await db.query.orders.findMany({ where: eq(orders.userId, user.id), orderBy: desc(orders.createdAt), with: { items: true } });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
      <section id="pedidos" className="card scroll-mt-28 p-6">
        <h1 className="mb-4 text-2xl font-black text-doshi-950">Mis pedidos</h1>
        {myOrders.length === 0 ? (
          <p className="text-gray-500">Aún no has hecho pedidos. <Link href="/" className="font-bold text-doshi-700">¡Ve a la tienda!</Link></p>
        ) : (
          <ul className="divide-y divide-doshi-100">
            {myOrders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <Link href={`/cuenta/pedidos/${o.id}`} className="font-bold hover:text-doshi-700">{o.reference}</Link>
                  <p className="text-xs text-gray-500">{formatDate(o.createdAt)} · {o.items.reduce((a, i) => a + i.quantity, 0)} artículos</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <StatusBadge status={o.status} />
                  <span className="font-black">{formatCOP(o.total)}</span>
                  {(o.status === "PENDING_PAYMENT" || o.status === "CANCELLED") && <PayAgainButton orderId={o.id} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="space-y-6">
        <section id="datos" className="card scroll-mt-28 p-6">
          <h2 className="mb-1 text-lg font-black">Mis datos</h2>
          <p className="mb-4 text-sm text-gray-500">{user.email}</p>
          <ProfileForm user={user} />
          <p className="mt-4 border-t border-doshi-100 pt-3 text-xs text-gray-500">
            {user.privacyAcceptedAt ? <>Aceptaste los <Link href="/terminos" className="font-semibold text-doshi-700">Términos</Link> y la <Link href="/privacidad" className="font-semibold text-doshi-700">Política de datos</Link> el {formatDate(user.privacyAcceptedAt)}</> : <>Consulta nuestros <Link href="/terminos" className="font-semibold text-doshi-700">Términos</Link> y la <Link href="/privacidad" className="font-semibold text-doshi-700">Política de datos</Link>.</>}
            <br />Para corregir o borrar tus datos escríbenos a {SITE.supportEmail}.
          </p>
        </section>
        <section className="card p-6">
          <h2 className="mb-1 text-lg font-black">Apariencia</h2>
          <p className="mb-3 text-sm text-gray-500">Elige cómo quieres ver la tienda.</p>
          <ThemeSelector initial={user.theme} />
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-black">Cambiar contraseña</h2>
          <PasswordForm />
        </section>
      </div>
    </div>
  );
}
