import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/* Estadísticas del Resumen: visitas (tabla "visits"), cuentas nuevas y pedidos.
   Todo se agrupa por día en hora de Colombia. */

const TZ = "America/Bogota";
type Row = Record<string, unknown>;
const rows = async <T,>(q: ReturnType<typeof sql>) => ((await db.execute(q)) as unknown as { rows: T[] }).rows;
const n = (v: unknown) => Number(v ?? 0);

export type DayPoint = { day: string; visitors: number; members: number; views: number; signups: number };
export type Analytics = {
  days: number;
  series: DayPoint[];
  now: { visitors: number; views: number; members: number; signups: number; mobile: number };
  prev: { visitors: number; views: number; signups: number };
  newVsReturning: { nuevos: number; recurrentes: number };
  funnel: { label: string; value: number }[];
  topProducts: { slug: string; name: string; visitors: number; carts: number }[];
  frequent: { id: string; name: string; email: string; days: number; lastAt: string; orders: number }[];
  latestUsers: { id: string; name: string; email: string; createdAt: string; orders: number }[];
  trackingSince: string | null;
};

export async function getAnalytics(days: 7 | 30): Promise<Analytics> {
  const from = sql`(date_trunc('day', now() AT TIME ZONE ${TZ}) - make_interval(days => ${days - 1})) AT TIME ZONE ${TZ}`;
  const prevFrom = sql`(date_trunc('day', now() AT TIME ZONE ${TZ}) - make_interval(days => ${days * 2 - 1})) AT TIME ZONE ${TZ}`;

  const [series, now, prev, nvr, funnelV, funnelO, top, frequent, latest, since] = await Promise.all([
    // Serie diaria: visitantes únicos, con sesión, páginas vistas y cuentas nuevas
    rows<Row>(sql`
      WITH d AS (SELECT generate_series(0, ${days - 1}) AS i),
      days AS (SELECT (date_trunc('day', now() AT TIME ZONE ${TZ}) - make_interval(days => i))::date AS day FROM d),
      v AS (SELECT (at AT TIME ZONE ${TZ})::date AS day, count(DISTINCT visitor) AS visitors,
                   count(DISTINCT visitor) FILTER (WHERE user_id IS NOT NULL) AS members, count(*) FILTER (WHERE kind = 'page') AS views
            FROM visits WHERE at >= ${from} GROUP BY 1),
      u AS (SELECT (created_at AT TIME ZONE ${TZ})::date AS day, count(*) AS signups FROM users WHERE role = 'CUSTOMER' AND created_at >= ${from} GROUP BY 1)
      SELECT to_char(days.day, 'YYYY-MM-DD') AS day, coalesce(v.visitors, 0) AS visitors, coalesce(v.members, 0) AS members,
             coalesce(v.views, 0) AS views, coalesce(u.signups, 0) AS signups
      FROM days LEFT JOIN v USING (day) LEFT JOIN u USING (day) ORDER BY days.day`),
    rows<Row>(sql`SELECT count(DISTINCT visitor) AS visitors, count(*) FILTER (WHERE kind = 'page') AS views,
      count(DISTINCT visitor) FILTER (WHERE user_id IS NOT NULL) AS members,
      count(DISTINCT visitor) FILTER (WHERE device = 'mobile') AS mobile,
      (SELECT count(*) FROM users WHERE role = 'CUSTOMER' AND created_at >= ${from}) AS signups
      FROM visits WHERE at >= ${from}`),
    rows<Row>(sql`SELECT count(DISTINCT visitor) AS visitors, count(*) FILTER (WHERE kind = 'page') AS views,
      (SELECT count(*) FROM users WHERE role = 'CUSTOMER' AND created_at >= ${prevFrom} AND created_at < ${from}) AS signups
      FROM visits WHERE at >= ${prevFrom} AND at < ${from}`),
    // Nuevos = su primera visita cae en el período; recurrentes = ya habían venido antes
    rows<Row>(sql`WITH p AS (SELECT DISTINCT visitor FROM visits WHERE at >= ${from}),
      f AS (SELECT visitor, min(at) AS first FROM visits WHERE visitor IN (SELECT visitor FROM p) GROUP BY visitor)
      SELECT count(*) FILTER (WHERE first >= ${from}) AS nuevos, count(*) FILTER (WHERE first < ${from}) AS recurrentes FROM f`),
    // Embudo (visitantes únicos del período)
    rows<Row>(sql`SELECT count(DISTINCT visitor) AS visitas,
      count(DISTINCT visitor) FILTER (WHERE path LIKE '/producto/%' AND kind = 'page') AS producto,
      count(DISTINCT visitor) FILTER (WHERE kind = 'cart') AS carrito,
      count(DISTINCT visitor) FILTER (WHERE path = '/checkout') AS checkout
      FROM visits WHERE at >= ${from}`),
    rows<Row>(sql`SELECT count(*) AS pedidos, count(*) FILTER (WHERE paid_at IS NOT NULL) AS pagados FROM orders WHERE created_at >= ${from}`),
    // Productos más vistos
    rows<Row>(sql`SELECT substring(v.path from 11) AS slug, coalesce(p.name, substring(v.path from 11)) AS name,
      count(DISTINCT v.visitor) FILTER (WHERE v.kind = 'page') AS visitors, count(DISTINCT v.visitor) FILTER (WHERE v.kind = 'cart') AS carts
      FROM visits v LEFT JOIN products p ON p.slug = substring(v.path from 11)
      WHERE v.at >= ${from} AND v.path LIKE '/producto/%' GROUP BY 1, 2 ORDER BY 3 DESC, 4 DESC LIMIT 8`),
    // Clientes que más vuelven (últimos 30 días, por días distintos con visita)
    rows<Row>(sql`SELECT u.id, u.name, u.email, count(DISTINCT (v.at AT TIME ZONE ${TZ})::date) AS days, max(v.at) AS last_at,
      (SELECT count(*) FROM orders o WHERE o.user_id = u.id) AS orders
      FROM visits v JOIN users u ON u.id = v.user_id
      WHERE v.at >= now() - interval '30 days' AND u.role = 'CUSTOMER'
      GROUP BY u.id, u.name, u.email ORDER BY 4 DESC, 5 DESC LIMIT 10`),
    rows<Row>(sql`SELECT u.id, u.name, u.email, u.created_at, (SELECT count(*) FROM orders o WHERE o.user_id = u.id) AS orders
      FROM users u WHERE u.role = 'CUSTOMER' ORDER BY u.created_at DESC LIMIT 8`),
    rows<Row>(sql`SELECT min(at) AS since FROM visits`),
  ]);

  const f = funnelV[0] ?? {}, o = funnelO[0] ?? {};
  return {
    days,
    series: series.map((r) => ({ day: String(r.day), visitors: n(r.visitors), members: n(r.members), views: n(r.views), signups: n(r.signups) })),
    now: { visitors: n(now[0]?.visitors), views: n(now[0]?.views), members: n(now[0]?.members), signups: n(now[0]?.signups), mobile: n(now[0]?.mobile) },
    prev: { visitors: n(prev[0]?.visitors), views: n(prev[0]?.views), signups: n(prev[0]?.signups) },
    newVsReturning: { nuevos: n(nvr[0]?.nuevos), recurrentes: n(nvr[0]?.recurrentes) },
    funnel: [
      { label: "Visitaron la tienda", value: n(f.visitas) },
      { label: "Vieron un producto", value: n(f.producto) },
      { label: "Agregaron al carrito", value: n(f.carrito) },
      { label: "Llegaron al checkout", value: n(f.checkout) },
      { label: "Hicieron un pedido", value: n(o.pedidos) },
      { label: "Pagaron", value: n(o.pagados) },
    ],
    topProducts: top.map((r) => ({ slug: String(r.slug), name: String(r.name), visitors: n(r.visitors), carts: n(r.carts) })),
    frequent: frequent.map((r) => ({ id: String(r.id), name: String(r.name), email: String(r.email), days: n(r.days), lastAt: new Date(String(r.last_at)).toISOString(), orders: n(r.orders) })),
    latestUsers: latest.map((r) => ({ id: String(r.id), name: String(r.name), email: String(r.email), createdAt: new Date(String(r.created_at)).toISOString(), orders: n(r.orders) })),
    trackingSince: since[0]?.since ? new Date(String(since[0].since)).toISOString() : null,
  };
}
