import Link from "next/link";
import { getAnalytics } from "@/lib/analytics";
import { VisitsChart } from "./visits-chart";

const fmtDate = (iso: string) => new Date(iso).toLocaleString("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 60 ? `hace ${Math.max(1, m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
};

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev) return <span className="text-xs text-gray-400">sin datos del período anterior</span>;
  const p = Math.round(((now - prev) / prev) * 100);
  return <span className={`text-xs font-bold ${p >= 0 ? "text-emerald-700" : "text-red-600"}`}>{p >= 0 ? "▲" : "▼"} {Math.abs(p)}% vs. período anterior</span>;
}

/** Bloque del Resumen: flujo de visitantes, cuentas nuevas, clientes frecuentes, embudo y productos más vistos */
export async function VisitsSection({ days }: { days: 7 | 30 }) {
  const a = await getAnalytics(days);
  const pctMobile = a.now.visitors ? Math.round((a.now.mobile / a.now.visitors) * 100) : 0;
  const tot = a.newVsReturning.nuevos + a.newVsReturning.recurrentes;
  const pctNew = tot ? Math.round((a.newVsReturning.nuevos / tot) * 100) : 0;
  const funnelTop = Math.max(1, a.funnel[0].value);

  const tiles = [
    { label: "Visitantes únicos", value: a.now.visitors, extra: <Delta now={a.now.visitors} prev={a.prev.visitors} /> },
    { label: "Páginas vistas", value: a.now.views, extra: <Delta now={a.now.views} prev={a.prev.views} /> },
    { label: "Cuentas nuevas", value: a.now.signups, extra: <Delta now={a.now.signups} prev={a.prev.signups} /> },
    { label: "Nuevos / recurrentes", value: tot ? `${pctNew}% / ${100 - pctNew}%` : "—", extra: <span className="text-xs text-gray-500">{a.newVsReturning.nuevos} primera vez · {a.newVsReturning.recurrentes} volvieron</span> },
    { label: "Desde el celular", value: a.now.visitors ? `${pctMobile}%` : "—", extra: <span className="text-xs text-gray-500">{a.now.mobile} de {a.now.visitors} visitantes</span> },
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-black text-doshi-950">📈 Flujo de visitantes</h2>
          <p className="text-xs text-gray-500">
            Visitas a la tienda (sin contar las tuyas ni bots), anónimas.{" "}
            {a.trackingSince ? <>Midiendo desde el {fmtDate(a.trackingSince)}.</> : <>Aún no hay visitas registradas: empiezan a contarse desde hoy.</>}
          </p>
        </div>
        <div className="flex gap-1 rounded-xl bg-gray-100 p-1 text-sm font-bold">
          {([7, 30] as const).map((d) => (
            <Link key={d} href={d === 7 ? "/admin" : "/admin?rango=30"} scroll={false}
              className={`rounded-lg px-3 py-1 ${days === d ? "bg-white text-doshi-800 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>{d} días</Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="card p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{t.label}</p>
            <p className="mt-1 text-2xl font-black text-doshi-900">{t.value}</p>
            {t.extra}
          </div>
        ))}
      </div>

      <div className="card p-5"><VisitsChart series={a.series} /></div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="font-black">🛒 Embudo de compra <span className="text-xs font-normal text-gray-500">(últimos {days} días)</span></h3>
          <ul className="mt-3 space-y-2">
            {a.funnel.map((f, i) => {
              const pct = Math.round((f.value / funnelTop) * 100);
              return (
                <li key={f.label} className="text-sm">
                  <div className="flex justify-between"><span>{f.label}</span><span className="font-bold">{f.value}{i > 0 && <span className="ml-1 text-xs font-normal text-gray-500">({pct}%)</span>}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-doshi-600" style={{ width: `${Math.min(100, Math.max(f.value ? 2 : 0, pct))}%` }} /></div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[11px] text-gray-500">Personas distintas en cada paso. Pedidos y pagos salen de los pedidos creados en el período.</p>
        </div>

        <div className="card p-5">
          <h3 className="font-black">👀 Productos más vistos</h3>
          {a.topProducts.length ? (
            <table className="mt-2 w-full text-sm">
              <thead><tr className="text-left text-xs text-gray-500"><th className="py-1 font-semibold">Producto</th><th className="py-1 text-right font-semibold">Lo vieron</th><th className="py-1 text-right font-semibold">Al carrito</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {a.topProducts.map((p) => (
                  <tr key={p.slug}><td className="py-1.5"><Link href={`/producto/${p.slug}`} target="_blank" className="font-semibold text-doshi-700 hover:underline">{p.name}</Link></td><td className="py-1.5 text-right font-bold">{p.visitors}</td><td className="py-1.5 text-right">{p.carts}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="mt-3 text-sm text-gray-500">Todavía no hay visitas a productos.</p>}
        </div>

        <div className="card p-5">
          <h3 className="font-black">⭐ Clientes que más vuelven <span className="text-xs font-normal text-gray-500">(últimos 30 días)</span></h3>
          {a.frequent.length ? (
            <ul className="mt-2 divide-y divide-gray-100 text-sm">
              {a.frequent.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0"><p className="truncate font-bold">{u.name}</p><p className="truncate text-xs text-gray-500">{u.email}</p></div>
                  <div className="shrink-0 text-right text-xs"><p><b className="text-sm text-doshi-900">{u.days}</b> {u.days === 1 ? "día" : "días"} · {u.orders} {u.orders === 1 ? "pedido" : "pedidos"}</p><p className="text-gray-500">{ago(u.lastAt)}</p></div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-gray-500">Aparecen aquí los clientes con sesión iniciada que visitan la tienda.</p>}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between"><h3 className="font-black">🆕 Cuentas nuevas</h3><Link href="/admin/clientes" className="text-sm font-bold text-doshi-700">Ver clientes →</Link></div>
          <ul className="mt-2 divide-y divide-gray-100 text-sm">
            {a.latestUsers.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0"><p className="truncate font-bold">{u.name}</p><p className="truncate text-xs text-gray-500">{u.email}</p></div>
                <div className="shrink-0 text-right text-xs"><p className="text-gray-700">{fmtDate(u.createdAt)}</p><p className={u.orders ? "font-bold text-emerald-700" : "text-gray-400"}>{u.orders ? `${u.orders} ${u.orders === 1 ? "pedido" : "pedidos"}` : "sin pedidos"}</p></div>
              </li>
            ))}
            {a.latestUsers.length === 0 && <li className="py-3 text-gray-500">Aún no hay clientes registrados.</li>}
          </ul>
        </div>
      </div>
    </section>
  );
}
