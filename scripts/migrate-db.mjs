// Copia TODOS los datos de una base de datos a otra (ej.: Supabase → Render).
// Uso (en la "Shell" del servicio en Render, después del primer despliegue, que crea las tablas solo):
//   SOURCE_DATABASE_URL="postgresql://...supabase..." node scripts/migrate-db.mjs
// El destino es la DATABASE_URL del servicio. Borra lo que haya en el destino y lo reemplaza por lo del origen.
import pg from "pg";

// --only-if-empty: modo automático al arrancar en Render. Solo copia si la base destino aún no tiene usuarios
// (la primera vez); después nunca vuelve a tocar nada. Sin SOURCE_DATABASE_URL simplemente no hace nada.
const ONLY_IF_EMPTY = process.argv.includes("--only-if-empty");
const SRC = process.env.SOURCE_DATABASE_URL;
const DST = process.env.TARGET_DATABASE_URL || process.env.DATABASE_URL;
if (ONLY_IF_EMPTY && (!SRC || !DST)) { console.log("[migrate-db] Sin SOURCE_DATABASE_URL: nada que copiar."); process.exit(0); }
if (!SRC || !DST) {
  console.error("Falta SOURCE_DATABASE_URL (origen) o DATABASE_URL (destino).");
  process.exit(1);
}
if (SRC === DST) {
  console.error("El origen y el destino son la misma base de datos. Nada que hacer.");
  process.exit(1);
}
// Sin SSL solo en conexiones locales o internas de Render (host sin punto, ej. "dpg-xxxx-a"); por internet siempre con SSL
const ssl = (url) => {
  const host = new URL(url).hostname;
  return !host || host === "localhost" || host === "127.0.0.1" || !host.includes(".") ? undefined : { rejectUnauthorized: false };
};
const src = new pg.Client({ connectionString: SRC, ssl: ssl(SRC) });
const dst = new pg.Client({ connectionString: DST, ssl: ssl(DST) });
const SKIP = new Set(["rate_limits"]); // contadores temporales: no hace falta copiarlos
const q = (s) => `"${s.replace(/"/g, '""')}"`;

if (ONLY_IF_EMPTY) {
  await dst.connect();
  const { rows } = await dst.query(`select to_regclass('public.users') as t`);
  const n = rows[0].t ? (await dst.query("select count(*)::int n from users")).rows[0].n : 0;
  if (n > 0) { console.log("[migrate-db] La base destino ya tiene datos: no se copia nada."); await dst.end(); process.exit(0); }
} else await dst.connect();
await src.connect();
console.log("Conectado al origen y al destino.");

// Tablas del destino (ya creadas por la tienda al arrancar) y del origen
const tablesOf = async (c) => (await c.query(`select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE'`)).rows.map((r) => r.table_name);
const dstTables = await tablesOf(dst);
const srcTables = new Set(await tablesOf(src));
const tables = dstTables.filter((t) => srcTables.has(t) && !SKIP.has(t));
if (!tables.length) { console.error("El destino no tiene tablas: abre primero la tienda en Render para que las cree."); process.exit(1); }

// Orden según las relaciones (primero las tablas de las que dependen otras)
const fks = (await dst.query(`
  select tc.table_name as child, ccu.table_name as parent
  from information_schema.table_constraints tc
  join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name and ccu.table_schema = tc.table_schema
  where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'`)).rows;
const order = [];
const seen = new Set();
const visit = (t, stack = new Set()) => {
  if (seen.has(t) || stack.has(t)) return;
  stack.add(t);
  for (const f of fks) if (f.child === t && f.parent !== t && tables.includes(f.parent)) visit(f.parent, stack);
  seen.add(t);
  order.push(t);
};
tables.forEach((t) => visit(t));

const colsOf = async (c, t) => (await c.query(`select column_name, data_type from information_schema.columns where table_schema='public' and table_name=$1 order by ordinal_position`, [t])).rows;

await dst.query("begin");
try {
  await dst.query(`truncate ${order.map(q).join(", ")} cascade`);
  for (const t of order) {
    const sCols = new Set((await colsOf(src, t)).map((c) => c.column_name));
    const cols = (await colsOf(dst, t)).filter((c) => sCols.has(c.column_name));
    const names = cols.map((c) => q(c.column_name)).join(", ");
    const isJson = cols.map((c) => c.data_type === "json" || c.data_type === "jsonb");
    const { rows } = await src.query(`select ${names} from ${q(t)}`);
    // Por tandas: las tablas con fotos van de a pocas filas
    const batch = cols.some((c) => c.data_type === "bytea") ? 5 : 200;
    for (let i = 0; i < rows.length; i += batch) {
      const chunk = rows.slice(i, i + batch);
      const params = [];
      const tuples = chunk.map((r) => `(${cols.map((c, j) => {
        let v = r[c.column_name];
        if (isJson[j] && v !== null) v = JSON.stringify(v);
        params.push(v);
        return `$${params.length}`;
      }).join(", ")})`);
      await dst.query(`insert into ${q(t)} (${names}) values ${tuples.join(", ")}`, params);
    }
    console.log(`  ✔ ${t}: ${rows.length} fila(s)`);
  }
  // Verificación: mismas cantidades en origen y destino
  for (const t of order) {
    const [a, b] = await Promise.all([src.query(`select count(*)::int n from ${q(t)}`), dst.query(`select count(*)::int n from ${q(t)}`)]);
    if (a.rows[0].n !== b.rows[0].n) throw new Error(`La tabla ${t} no quedó igual (${a.rows[0].n} vs ${b.rows[0].n})`);
  }
  await dst.query("commit");
  console.log(`\nListo: ${order.length} tablas copiadas y verificadas.`);
} catch (e) {
  await dst.query("rollback");
  console.error("\nNo se copió nada (se deshizo todo):", e.message);
  process.exitCode = 1;
} finally {
  await src.end();
  await dst.end();
}
