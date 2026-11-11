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
  `CREATE TABLE IF NOT EXISTS "shipments" (
     "id" text PRIMARY KEY NOT NULL,
     "tracking" text NOT NULL,
     "order_id" text,
     "status" text DEFAULT 'Generada' NOT NULL,
     "carrier" text DEFAULT 'Servientrega' NOT NULL,
     "service" text DEFAULT 'ESTÁNDAR' NOT NULL,
     "payment" text DEFAULT 'contado' NOT NULL,
     "cod_amount" integer,
     "notes" text,
     "sender" jsonb NOT NULL,
     "recipient" jsonb NOT NULL,
     "pkg" jsonb NOT NULL,
     "auto_created" boolean DEFAULT false NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "shipments_tracking_unique" UNIQUE("tracking"),
     CONSTRAINT "shipments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null
   )`,
  `CREATE INDEX IF NOT EXISTS "shipments_order_idx" ON "shipments" ("order_id")`,
  `CREATE INDEX IF NOT EXISTS "shipments_status_idx" ON "shipments" ("status")`,
  `CREATE TABLE IF NOT EXISTS "settings" (
     "key" text PRIMARY KEY NOT NULL,
     "value" jsonb NOT NULL,
     "updated_at" timestamp with time zone DEFAULT now() NOT NULL
   )`,
  // Protege las tablas nuevas de la API pública de Supabase (la app es dueña de las tablas y no se ve afectada)
  `ALTER TABLE "shipments" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY`,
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
