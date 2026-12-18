import { SITE } from "@/lib/site";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, orders } from "@/db";
import { requireUser } from "@/lib/auth";
import { formatCOP, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { invoicePath, isPaidOrder } from "@/lib/invoices";
import { PayAgainButton } from "@/components/pay-again-button";
import { transferActive } from "@/lib/transfer";
import { ProfileForm, PasswordForm } from "./forms";
import { ThemeSelector } from "@/components/theme-selector";
import { logoutAction } from "@/app/actions/auth";
import { BoxIcon, ChevronRightIcon, LockIcon, LogoutIcon, PaletteIcon, UserIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mi cuenta" };

const SECTIONS = ["pedidos", "datos", "apariencia", "seguridad"] as const;
type Section = (typeof SECTIONS)[number];
const THEME_LABEL = { system: "Automático", light: "Claro", dark: "Oscuro" } as const;

/**
 * Mi cuenta organizada por opciones:
 * - Computador: menú a la izquierda y solo la opción elegida a la derecha.
 * - Celular: primero la lista de opciones; al tocar una se abre con "← Mi cuenta" para volver.
 */
export default async function AccountPage({ searchParams }: { searchParams: { seccion?: string; clave?: string } }) {
  const user = await requireUser("/cuenta");
  const chosen = SECTIONS.includes(searchParams.seccion as Section) ? (searchParams.seccion as Section) : null;
  const active: Section = chosen ?? "pedidos";
  const transfer = await transferActive();
  const myOrders = await db.query.orders.findMany({ where: eq(orders.userId, user.id), orderBy: desc(orders.createdAt), with: { items: true } });
  const pendingPay = myOrders.filter((o) => o.status === "PENDING_PAYMENT").length;
  const theme = (user.theme ?? "system") as keyof typeof THEME_LABEL;

  const items: { id: Section; title: string; desc: string; Icon: typeof BoxIcon; badge?: string; alert?: boolean }[] = [
    { id: "pedidos", title: "Mis pedidos", desc: myOrders.length ? `${myOrders.length} pedido${myOrders.length !== 1 ? "s" : ""}${pendingPay ? ` · ${pendingPay} por pagar` : ""}` : "Aún no tienes pedidos", Icon: BoxIcon, badge: pendingPay ? String(pendingPay) : undefined, alert: pendingPay > 0 },
    { id: "datos", title: "Mis datos", desc: "Nombre, documento y dirección de envío", Icon: UserIcon },
    { id: "apariencia", title: "Apariencia", desc: THEME_LABEL[theme] ?? "Automático", Icon: PaletteIcon },
    { id: "seguridad", title: "Seguridad", desc: "Cambiar contraseña", Icon: LockIcon },
  ];
  const initial = (user.name.trim()[0] ?? "?").toUpperCase();

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* ── Menú de opciones ── */}
      <aside className={`space-y-3 lg:sticky lg:top-24 lg:h-fit ${chosen ? "hidden lg:block" : ""}`}>
        <div className="card flex items-center gap-3 p-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-doshi-600 text-xl font-black text-white">{initial}</span>
          <div className="min-w-0">
            <p className="truncate font-black text-doshi-950 dark:text-white">{user.name}</p>
            <p className="truncate text-xs text-gray-500">{user.email}</p>
          </div>
        </div>

        <nav aria-label="Opciones de mi cuenta" className="card overflow-hidden p-1.5">
          {items.map(({ id, title, desc, Icon, badge, alert }) => {
            const on = active === id;
            return (
              <Link key={id} href={`/cuenta?seccion=${id}`} aria-current={on ? "page" : undefined} scroll={false}
                className={`group flex items-center gap-3 rounded-xl px-3 py-3 transition ${on ? "lg:bg-doshi-600 lg:text-white" : "hover:bg-doshi-50 dark:hover:bg-[#2c2246]"}`}>
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${on ? "bg-doshi-100 text-doshi-700 lg:bg-white/20 lg:text-white" : "bg-doshi-100 text-doshi-700 dark:bg-[#2c2246] dark:text-doshi-200"}`}><Icon className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{title}</span>
                  <span className={`block truncate text-xs ${on ? "text-gray-500 lg:text-doshi-100" : alert ? "font-semibold text-amber-700 dark:text-amber-400" : "text-gray-500"}`}>{desc}</span>
                </span>
                {badge && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-pink-500 px-1.5 text-[11px] font-black text-white">{badge}</span>}
                <ChevronRightIcon className={`h-4 w-4 shrink-0 ${on ? "text-gray-400 lg:text-white" : "text-gray-400"}`} />
              </Link>
            );
          })}
        </nav>

        <form action={logoutAction}>
          <button className="card flex w-full items-center gap-3 px-4 py-3 text-left font-bold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30">
            <LogoutIcon className="h-5 w-5" /> Cerrar sesión
          </button>
        </form>
      </aside>

      {/* ── Contenido de la opción elegida ── */}
      <div className={chosen ? "" : "hidden lg:block"}>
        <Link href="/cuenta" scroll={false} className="mb-3 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold text-doshi-700 hover:bg-doshi-50 dark:text-doshi-300 lg:hidden">
          <ChevronRightIcon className="h-4 w-4 rotate-180" /> Mi cuenta
        </Link>

        {searchParams.clave === "actualizada" && (
          <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">✔ Listo, tu contraseña quedó cambiada. Por seguridad cerramos tu sesión en los otros dispositivos.</p>
        )}
        {active === "pedidos" && (
          <section className="card fade-up p-6">
            <h1 className="mb-4 text-2xl font-black text-doshi-950">Mis pedidos</h1>
            {myOrders.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-doshi-50 text-doshi-600"><BoxIcon className="h-7 w-7" /></span>
                <p className="text-gray-500">Aún no has hecho pedidos.</p>
                <Link href="/" className="btn-primary">Ir a la tienda</Link>
              </div>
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
                      {(o.status === "PENDING_PAYMENT" || o.status === "CANCELLED") && <PayAgainButton orderId={o.id} transfer={transfer} label={transfer ? "Pagar / enviar comprobante" : "Pagar ahora"} />}
                      {isPaidOrder(o) && <a href={invoicePath(o.id)} target="_blank" rel="noopener" className="btn-ghost px-2 py-1.5 text-xs" title="Comprobante de compra (PDF)">📄 Comprobante</a>}
                      <Link href={`/cuenta/pedidos/${o.id}`} className="btn-secondary px-3 py-1.5 text-xs">Ver detalle</Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {active === "datos" && (
          <section className="card fade-up max-w-2xl p-6">
            <h1 className="text-2xl font-black text-doshi-950">Mis datos</h1>
            <p className="mb-5 text-sm text-gray-500">Los usamos para tus envíos. Correo de la cuenta: <b>{user.email}</b></p>
            <ProfileForm user={user} />
            <p className="mt-5 border-t border-doshi-100 pt-3 text-xs text-gray-500">
              {user.privacyAcceptedAt ? <>Aceptaste los <Link href="/terminos" className="font-semibold text-doshi-700">Términos</Link> y la <Link href="/privacidad" className="font-semibold text-doshi-700">Política de datos</Link> el {formatDate(user.privacyAcceptedAt)}</> : <>Consulta nuestros <Link href="/terminos" className="font-semibold text-doshi-700">Términos</Link> y la <Link href="/privacidad" className="font-semibold text-doshi-700">Política de datos</Link>.</>}
              <br />Para corregir o borrar tus datos escríbenos por el chat de la tienda.
            </p>
          </section>
        )}

        {active === "apariencia" && (
          <section className="card fade-up max-w-2xl p-6">
            <h1 className="text-2xl font-black text-doshi-950">Apariencia</h1>
            <p className="mb-5 text-sm text-gray-500">Elige cómo quieres ver la tienda. Se guarda en tu cuenta y aplica en todos tus dispositivos.</p>
            <ThemeSelector initial={theme} />
          </section>
        )}

        {active === "seguridad" && (
          <section className="card fade-up max-w-2xl p-6">
            <h1 className="text-2xl font-black text-doshi-950">Seguridad</h1>
            <p className="mb-5 text-sm text-gray-500">Cambia tu contraseña. Usa mínimo 8 caracteres y no la compartas con nadie.</p>
            <PasswordForm />
          </section>
        )}
      </div>
    </div>
  );
}
