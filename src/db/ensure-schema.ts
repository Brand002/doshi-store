import { sql } from "drizzle-orm";
import { db } from "./index";

/**
 * Actualiza la base de datos automáticamente al arrancar la app (idempotente: se puede correr mil veces).
 * Así los cambios de estructura llegan a Supabase con cada deploy, sin tener que entrar al panel.
 */
const STATEMENTS = [
  `SELECT pg_advisory_xact_lock(424242)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "disabled" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_owner" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "restocked_at" timestamp with time zone`,
  `CREATE OR REPLACE FUNCTION public.products_track_restock() RETURNS trigger
   LANGUAGE plpgsql SET search_path = public AS $fn$
   BEGIN
     IF NEW.stock > 0 AND COALESCE(OLD.stock, 0) <= 0 THEN
       NEW.restocked_at := now();
     END IF;
     RETURN NEW;
   END
   $fn$`,
  `DO $do$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'products_restock') THEN
       CREATE TRIGGER products_restock BEFORE UPDATE OF stock ON public.products
       FOR EACH ROW EXECUTE FUNCTION public.products_track_restock();
     END IF;
   END $do$`,
];

const g = globalThis as unknown as { __schemaReady?: Promise<void> };

export function ensureSchema() {
  g.__schemaReady ??= db
    .transaction(async (trx) => {
      for (const s of STATEMENTS) await trx.execute(sql.raw(s));
    })
    .then(() => console.log("[db] estructura verificada"))
    .catch((e) => {
      g.__schemaReady = undefined; // reintentar en la próxima petición
      console.error("[db] no se pudo verificar la estructura:", e);
    });
  return g.__schemaReady;
}
