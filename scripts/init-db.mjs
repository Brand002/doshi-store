// Crea las tablas base en una base de datos NUEVA y vacía (ej.: la de Render la primera vez).
// Si la base ya tiene tablas, no hace nada. Las columnas y tablas nuevas las agrega la tienda sola al arrancar.
// Render lo ejecuta antes de cada despliegue (preDeployCommand en render.yaml).
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url || url.startsWith("pglite:")) { console.log("[init-db] Sin base de datos PostgreSQL configurada: nada que hacer."); process.exit(0); }
const host = new URL(url).hostname;
const ssl = !host || host === "localhost" || host === "127.0.0.1" || !host.includes(".") ? undefined : { rejectUnauthorized: false };
const c = new pg.Client({ connectionString: url, ssl });
await c.connect();
try {
  const { rows } = await c.query(`select to_regclass('public.users') as t`);
  if (rows[0].t) { console.log("[init-db] La base ya tiene tablas: no se toca nada."); process.exit(0); }
  const dir = path.join(process.cwd(), "drizzle");
  const files = fs.readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
  await c.query("begin");
  for (const f of files) {
    const sql = fs.readFileSync(path.join(dir, f), "utf8");
    for (const stmt of sql.split("--> statement-breakpoint")) {
      const s = stmt.trim();
      if (s) await c.query(s);
    }
    console.log(`[init-db] ✔ ${f}`);
  }
  await c.query("commit");
  console.log("[init-db] Tablas creadas.");
} catch (e) {
  await c.query("rollback").catch(() => {});
  console.error("[init-db] Error:", e.message);
  process.exitCode = 1;
} finally {
  await c.end();
}
