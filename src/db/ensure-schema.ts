import { sql } from "drizzle-orm";
import { db } from "./index";

/**
 * Actualiza la base de datos automáticamente al arrancar la app (idempotente: se puede correr mil veces).
 * Así los cambios de estructura llegan a Supabase con cada deploy, sin tener que entrar al panel.
 */
const STATEMENTS = [
  // Visitas para las estadísticas del Resumen
  `CREATE TABLE IF NOT EXISTS "visits" (
     "id" bigserial PRIMARY KEY NOT NULL,
     "at" timestamp with time zone DEFAULT now() NOT NULL,
     "visitor" text NOT NULL,
     "user_id" text,
     "path" text NOT NULL,
     "kind" text DEFAULT 'page' NOT NULL,
     "device" text DEFAULT 'desktop' NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS "visits_at_idx" ON "visits" ("at")`,
  `CREATE INDEX IF NOT EXISTS "visits_visitor_idx" ON "visits" ("visitor")`,
  `CREATE INDEX IF NOT EXISTS "visits_user_idx" ON "visits" ("user_id")`,
  `SELECT pg_advisory_xact_lock(424242)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "disabled" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_owner" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "restocked_at" timestamp with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "theme" text DEFAULT 'light' NOT NULL`,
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
  `CREATE TABLE IF NOT EXISTS "chat_conversations" (
     "id" text PRIMARY KEY NOT NULL,
     "token" text NOT NULL,
     "user_id" text,
     "name" text DEFAULT 'Visitante' NOT NULL,
     "email" text,
     "status" text DEFAULT 'bot' NOT NULL,
     "admin_id" text,
     "admin_name" text,
     "handoff_at" timestamp with time zone,
     "admin_seen_at" timestamp with time zone,
     "last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "chat_conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null,
     CONSTRAINT "chat_conversations_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE set null
   )`,
  `CREATE TABLE IF NOT EXISTS "chat_messages" (
     "id" text PRIMARY KEY NOT NULL,
     "conversation_id" text NOT NULL,
     "role" text NOT NULL,
     "content" text NOT NULL,
     "author_name" text,
     "created_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "chat_messages_conversation_id_chat_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."chat_conversations"("id") ON DELETE cascade
   )`,
  `CREATE INDEX IF NOT EXISTS "chat_conv_status_idx" ON "chat_conversations" ("status")`,
  `CREATE INDEX IF NOT EXISTS "chat_conv_last_idx" ON "chat_conversations" ("last_message_at")`,
  `CREATE INDEX IF NOT EXISTS "chat_msg_conv_idx" ON "chat_messages" ("conversation_id","created_at")`,
  `CREATE TABLE IF NOT EXISTS "push_subscriptions" (
     "id" text PRIMARY KEY NOT NULL,
     "user_id" text NOT NULL,
     "endpoint" text NOT NULL,
     "p256dh" text NOT NULL,
     "auth" text NOT NULL,
     "user_agent" text,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint"),
     CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade
   )`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "discount" integer DEFAULT 0 NOT NULL`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "coupon_code" text`,
  `CREATE TABLE IF NOT EXISTS "coupons" (
     "id" text PRIMARY KEY NOT NULL,
     "code" text NOT NULL,
     "type" text NOT NULL,
     "value" integer NOT NULL,
     "min_subtotal" integer DEFAULT 0 NOT NULL,
     "category_id" text,
     "starts_at" timestamp with time zone,
     "ends_at" timestamp with time zone,
     "max_uses" integer,
     "uses" integer DEFAULT 0 NOT NULL,
     "active" boolean DEFAULT true NOT NULL,
     "description" text,
     "created_by" text,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "coupons_code_unique" UNIQUE("code"),
     CONSTRAINT "coupons_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null
   )`,
  `CREATE TABLE IF NOT EXISTS "agent_conversations" (
     "id" text PRIMARY KEY NOT NULL,
     "admin_id" text,
     "title" text DEFAULT 'Nueva conversación' NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "agent_conversations_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE cascade
   )`,
  `CREATE TABLE IF NOT EXISTS "agent_messages" (
     "id" text PRIMARY KEY NOT NULL,
     "conversation_id" text NOT NULL,
     "role" text NOT NULL,
     "content" text NOT NULL,
     "agent" text,
     "attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
     "run_id" text,
     "created_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "agent_messages_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."agent_conversations"("id") ON DELETE cascade
   )`,
  `CREATE INDEX IF NOT EXISTS "agent_msg_conv_idx" ON "agent_messages" ("conversation_id","created_at")`,
  `CREATE TABLE IF NOT EXISTS "agent_actions" (
     "id" text PRIMARY KEY NOT NULL,
     "conversation_id" text,
     "type" text NOT NULL,
     "payload" jsonb NOT NULL,
     "summary" text NOT NULL,
     "status" text DEFAULT 'pending' NOT NULL,
     "result" text,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     "decided_at" timestamp with time zone,
     CONSTRAINT "agent_actions_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."agent_conversations"("id") ON DELETE set null
   )`,
  `CREATE TABLE IF NOT EXISTS "agent_runs" (
     "id" text PRIMARY KEY NOT NULL,
     "conversation_id" text,
     "admin_name" text,
     "input" text NOT NULL,
     "agent" text,
     "route" text,
     "status" text DEFAULT 'ok' NOT NULL,
     "error" text,
     "steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
     "llm_calls" integer DEFAULT 0 NOT NULL,
     "ms" integer DEFAULT 0 NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "agent_runs_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."agent_conversations"("id") ON DELETE set null
   )`,
  `CREATE INDEX IF NOT EXISTS "agent_runs_created_idx" ON "agent_runs" ("created_at")`,
  `ALTER TABLE "coupons" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "agent_conversations" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "agent_messages" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "agent_actions" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "agent_runs" ENABLE ROW LEVEL SECURITY`,
  `CREATE TABLE IF NOT EXISTS "product_images" (
     "id" text PRIMARY KEY NOT NULL,
     "product_id" text NOT NULL,
     "position" integer DEFAULT 0 NOT NULL,
     "data" bytea NOT NULL,
     "mime" text NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "product_images_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade
   )`,
  `CREATE INDEX IF NOT EXISTS "product_images_product_idx" ON "product_images" ("product_id","position")`,
  `ALTER TABLE "product_images" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "sizes" text`,
  `ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "size" text`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "terms_accepted_at" timestamp with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "privacy_accepted_at" timestamp with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "legal_version" text`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "marketing_opt_in" boolean DEFAULT false NOT NULL`,
  // Protege las tablas nuevas de la API pública de Supabase (la app es dueña de las tablas y no se ve afectada)
  `ALTER TABLE "shipments" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "chat_conversations" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "chat_messages" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "push_subscriptions" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "push_subscriptions" ADD COLUMN IF NOT EXISTS "last_status" text`,
  `ALTER TABLE "push_subscriptions" ADD COLUMN IF NOT EXISTS "last_sent_at" timestamp with time zone`,
  `ALTER TABLE "push_subscriptions" ADD COLUMN IF NOT EXISTS "last_ack_at" timestamp with time zone`,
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
  // Apariencia automática por defecto (una sola vez: pasa a "automático" a quienes tenían el claro que venía por defecto)
  `ALTER TABLE "users" ALTER COLUMN "theme" SET DEFAULT 'system'`,
  `DO $$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM "settings" WHERE "key" = 'theme_default_system') THEN
       UPDATE "users" SET "theme" = 'system' WHERE "theme" = 'light';
       INSERT INTO "settings" ("key", "value") VALUES ('theme_default_system', 'true'::jsonb);
     END IF;
   END $$`,
  // Seguridad: límites de intentos (login, registro, cupones, chat…) y versión de sesión (cerrar otras sesiones al cambiar la contraseña)
  `CREATE TABLE IF NOT EXISTS "rate_limits" ("key" text PRIMARY KEY, "count" integer NOT NULL DEFAULT 0, "reset_at" timestamp with time zone NOT NULL)`,
  `ALTER TABLE "rate_limits" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "session_version" integer DEFAULT 0 NOT NULL`,
  // Comprobantes de compra (uno por pedido pagado, con consecutivo)
  `CREATE SEQUENCE IF NOT EXISTS "invoice_seq"`,
  `CREATE TABLE IF NOT EXISTS "invoices" (
  "id" text PRIMARY KEY NOT NULL,
  "seq" integer DEFAULT nextval('invoice_seq') NOT NULL,
  "number" text NOT NULL,
  "order_id" text NOT NULL,
  "data" jsonb NOT NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  "sent_at" timestamp with time zone,
  CONSTRAINT "invoices_seq_unique" UNIQUE("seq"),
  CONSTRAINT "invoices_number_unique" UNIQUE("number"),
  CONSTRAINT "invoices_order_id_unique" UNIQUE("order_id"),
  CONSTRAINT "invoices_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade
)`,
  `ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY`,
  // Recuperación de contraseña con código por correo
  `CREATE TABLE IF NOT EXISTS "password_resets" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL,
  "code_hash" text NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "used_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "password_resets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade
)`,
  `CREATE INDEX IF NOT EXISTS "password_resets_user_idx" ON "password_resets" ("user_id")`,
  `ALTER TABLE "password_resets" ENABLE ROW LEVEL SECURITY`,
  // Finanzas: costo de compra de los productos y gastos de la tienda
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "cost" integer`,
  `ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "unit_cost" integer`,
  `CREATE TABLE IF NOT EXISTS "expenses" (
  "id" text PRIMARY KEY NOT NULL,
  "date" timestamp with time zone NOT NULL,
  "category" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "amount" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS "expenses_date_idx" ON "expenses" ("date")`,
  `ALTER TABLE "expenses" ENABLE ROW LEVEL SECURITY`,
  // Pago por transferencia (QR / llave Bre-B) con comprobante que revisa un admin
  `ALTER TYPE "order_status" ADD VALUE IF NOT EXISTS 'PAYMENT_REVIEW' AFTER 'PENDING_PAYMENT'`,
  `CREATE TABLE IF NOT EXISTS "payment_proofs" (
  "id" text PRIMARY KEY NOT NULL,
  "order_id" text NOT NULL,
  "data" bytea NOT NULL,
  "mime" text NOT NULL,
  "source" text DEFAULT 'web' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "review_note" text,
  "reviewed_by" text,
  "reviewed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "payment_proofs_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade
)`,
  `CREATE INDEX IF NOT EXISTS "payment_proofs_order_idx" ON "payment_proofs" ("order_id")`,
  `ALTER TABLE "payment_proofs" ENABLE ROW LEVEL SECURITY`,
  // Envíoclick: ciudad con código DANE, cotización del checkout y guía real de la transportadora
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ship_dane" text`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ship_quote" jsonb`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ec_order_id" integer`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ec_tracker" text`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ec_label_url" text`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ec_cost" integer`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ec_status" text`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ec_sandbox" boolean`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ec_checked_at" timestamp with time zone`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "ec_detail" jsonb`,
  // Peso de cada producto (gramos) para cotizar el envío según el pedido
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "weight" integer`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "fragile" boolean DEFAULT false NOT NULL`,
  // Ícono elegido para cada categoría
  `ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "icon" text`,
  `ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "show_in_all" boolean DEFAULT true NOT NULL`,
  // Firma / dedicatoria y peso por talla
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "size_weights" jsonb`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "extras" jsonb`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "size_stock" jsonb`,
  // Promoción: precio antes (tachado)
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "compare_at" integer`,
  `ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "firma" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "dedicatoria" text`,
  `ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "extras_price" integer DEFAULT 0 NOT NULL`,
  // Pedidos que se pasaron a pagado/enviado a mano sin fecha de pago (antes no se guardaba): Finanzas no los veía.
  // Se les pone como fecha de pago su última actualización y quedan como "pago confirmado por la tienda" (sin comisión).
  `UPDATE "orders" SET "paid_at" = COALESCE("updated_at", "created_at"), "payment_status" = 'APPROVED', "payment_method" = COALESCE("payment_method", 'MANUAL')
    WHERE "paid_at" IS NULL AND "status" IN ('PAID', 'PREPARING', 'SHIPPED', 'DELIVERED')`,
  // Fotos que el cliente envía por el chat (se borran a los 5 días)
  `CREATE TABLE IF NOT EXISTS "chat_photos" (
     "id" text PRIMARY KEY NOT NULL,
     "conversation_id" text NOT NULL REFERENCES "chat_conversations"("id") ON DELETE cascade,
     "mime" text NOT NULL,
     "data" bytea NOT NULL,
     "size" integer NOT NULL,
     "can_publish" boolean DEFAULT false NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS "chat_photos_conv_idx" ON "chat_photos" ("conversation_id")`,
  `CREATE INDEX IF NOT EXISTS "chat_photos_created_idx" ON "chat_photos" ("created_at")`,
  // Chat general de la comunidad (solo texto, se borra cada semana)
  `CREATE TABLE IF NOT EXISTS "community_messages" (
     "id" text PRIMARY KEY NOT NULL,
     "author" text NOT NULL,
     "user_id" text,
     "visitor" text NOT NULL,
     "content" text NOT NULL,
     "created_at" timestamp(6) with time zone DEFAULT now() NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS "community_created_idx" ON "community_messages" ("created_at")`,
  `CREATE TABLE IF NOT EXISTS "community_bans" (
     "key" text PRIMARY KEY NOT NULL,
     "until" timestamp with time zone NOT NULL
   )`,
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
