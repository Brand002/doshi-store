import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

/**
 * Dos modos de base de datos:
 *  - DATABASE_URL="postgresql://..."  → PostgreSQL real (producción, Neon, Supabase, local)
 *  - DATABASE_URL="pglite:./.data"    → PostgreSQL embebido (PGlite). No hay que instalar nada:
 *                                       ideal para probar en tu PC. Los datos quedan en la carpeta indicada.
 */
type DB = NodePgDatabase<typeof schema>;
const url = process.env.DATABASE_URL || "pglite:./.data";
const g = globalThis as unknown as { __db?: DB };

function create(): DB {
  if (url.startsWith("pglite:") && process.env.VERCEL) {
    throw new Error("Falta DATABASE_URL en Vercel: pega la cadena de conexión de Supabase en Settings → Environment Variables.");
  }
  if (url.startsWith("pglite:")) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PGlite } = require("@electric-sql/pglite");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle } = require("drizzle-orm/pglite");
    const client = new PGlite(url.slice("pglite:".length));
    return drizzle(client, { schema }) as unknown as DB;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pool } = require("pg");
  const pool = new Pool({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    max: 10,
  });
  return drizzlePg(pool, { schema });
}

export const db: DB = g.__db ?? (g.__db = create());
export * from "./schema";
