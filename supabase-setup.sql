-- Doshi Store: tablas + seguridad + datos iniciales. Ejecutar UNA vez en Supabase > SQL Editor.
CREATE TYPE "public"."order_status" AS ENUM('PENDING_PAYMENT', 'PAID', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED');
CREATE TYPE "public"."role" AS ENUM('CUSTOMER', 'ADMIN');
CREATE TABLE IF NOT EXISTS "categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"emoji" text DEFAULT '✨',
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categories_name_unique" UNIQUE("name"),
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);

CREATE TABLE IF NOT EXISTS "order_items" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"product_id" text,
	"name" text NOT NULL,
	"price" integer NOT NULL,
	"quantity" integer NOT NULL
);

CREATE TABLE IF NOT EXISTS "orders" (
	"id" text PRIMARY KEY NOT NULL,
	"reference" text NOT NULL,
	"user_id" text NOT NULL,
	"status" "order_status" DEFAULT 'PENDING_PAYMENT' NOT NULL,
	"subtotal" integer NOT NULL,
	"shipping_cost" integer NOT NULL,
	"total" integer NOT NULL,
	"ship_name" text NOT NULL,
	"ship_email" text NOT NULL,
	"ship_phone" text NOT NULL,
	"ship_document" text NOT NULL,
	"ship_address" text NOT NULL,
	"ship_city" text NOT NULL,
	"ship_department" text NOT NULL,
	"ship_country" text NOT NULL,
	"ship_postal_code" text,
	"notes" text,
	"wompi_transaction_id" text,
	"payment_status" text,
	"payment_method" text,
	"paid_at" timestamp with time zone,
	"stock_discounted" boolean DEFAULT false NOT NULL,
	"carrier" text,
	"tracking_number" text,
	"admin_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_reference_unique" UNIQUE("reference")
);

CREATE TABLE IF NOT EXISTS "products" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price" integer NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"image_url" text,
	"image_data" "bytea",
	"image_mime" text,
	"category_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_slug_unique" UNIQUE("slug")
);

CREATE TABLE IF NOT EXISTS "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "role" DEFAULT 'CUSTOMER' NOT NULL,
	"phone" text,
	"document_type" text,
	"document_number" text,
	"address" text,
	"city" text,
	"department" text,
	"country" text DEFAULT 'Colombia',
	"postal_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);

DO $$ BEGIN
 ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "orders_status_idx" ON "orders" USING btree ("status");
CREATE INDEX IF NOT EXISTS "orders_user_idx" ON "orders" USING btree ("user_id");
CREATE INDEX IF NOT EXISTS "products_category_idx" ON "products" USING btree ("category_id");
CREATE INDEX IF NOT EXISTS "products_name_idx" ON "products" USING btree ("name");
ALTER TABLE "users" ADD COLUMN "disabled" boolean DEFAULT false NOT NULL;
ALTER TABLE "users" ADD COLUMN "is_owner" boolean DEFAULT false NOT NULL;

UPDATE "users" SET "is_owner" = true WHERE "email" = 'admin@doshi.co';
ALTER TABLE "products" ADD COLUMN "restocked_at" timestamp with time zone;
-- Trigger: marca automáticamente cuándo un producto agotado vuelve a tener inventario
CREATE OR REPLACE FUNCTION public.products_track_restock() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.stock > 0 AND COALESCE(OLD.stock, 0) <= 0 THEN
    NEW.restocked_at := now();
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS products_restock ON public.products;

CREATE TRIGGER products_restock BEFORE UPDATE OF stock ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_track_restock();

CREATE TABLE IF NOT EXISTS "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "shipments" (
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
	CONSTRAINT "shipments_tracking_unique" UNIQUE("tracking")
);

DO $$ BEGIN
 ALTER TABLE "shipments" ADD CONSTRAINT "shipments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "shipments_order_idx" ON "shipments" USING btree ("order_id");
CREATE INDEX IF NOT EXISTS "shipments_status_idx" ON "shipments" USING btree ("status");
CREATE TABLE "chat_conversations" (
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
   );

CREATE TABLE "chat_messages" (
     "id" text PRIMARY KEY NOT NULL,
     "conversation_id" text NOT NULL,
     "role" text NOT NULL,
     "content" text NOT NULL,
     "author_name" text,
     "created_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "chat_messages_conversation_id_chat_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."chat_conversations"("id") ON DELETE cascade
   );

CREATE INDEX "chat_conv_status_idx" ON "chat_conversations" ("status");

CREATE INDEX "chat_conv_last_idx" ON "chat_conversations" ("last_message_at");

CREATE INDEX "chat_msg_conv_idx" ON "chat_messages" ("conversation_id","created_at");

ALTER TABLE "users" ADD COLUMN "theme" text DEFAULT 'light' NOT NULL;

CREATE TABLE "push_subscriptions" (
     "id" text PRIMARY KEY NOT NULL,
     "user_id" text NOT NULL,
     "endpoint" text NOT NULL,
     "p256dh" text NOT NULL,
     "auth" text NOT NULL,
     "user_agent" text,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint"),
     CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade
   );

ALTER TABLE "push_subscriptions" ADD COLUMN "last_status" text;

ALTER TABLE "push_subscriptions" ADD COLUMN "last_sent_at" timestamp with time zone;

ALTER TABLE "push_subscriptions" ADD COLUMN "last_ack_at" timestamp with time zone;

ALTER TABLE "orders" ADD COLUMN "discount" integer DEFAULT 0 NOT NULL;

ALTER TABLE "orders" ADD COLUMN "coupon_code" text;

CREATE TABLE "coupons" (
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
   );

CREATE TABLE "agent_conversations" (
     "id" text PRIMARY KEY NOT NULL,
     "admin_id" text,
     "title" text DEFAULT 'Nueva conversación' NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "agent_conversations_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE cascade
   );

CREATE TABLE "agent_messages" (
     "id" text PRIMARY KEY NOT NULL,
     "conversation_id" text NOT NULL,
     "role" text NOT NULL,
     "content" text NOT NULL,
     "agent" text,
     "attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
     "run_id" text,
     "created_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "agent_messages_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."agent_conversations"("id") ON DELETE cascade
   );

CREATE INDEX "agent_msg_conv_idx" ON "agent_messages" ("conversation_id","created_at");

CREATE TABLE "agent_actions" (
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
   );

CREATE TABLE "agent_runs" (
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
   );

CREATE INDEX "agent_runs_created_idx" ON "agent_runs" ("created_at");

ALTER TABLE "coupons" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "agent_conversations" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "agent_messages" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "agent_actions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "agent_runs" ENABLE ROW LEVEL SECURITY;

CREATE TABLE "product_images" (
     "id" text PRIMARY KEY NOT NULL,
     "product_id" text NOT NULL,
     "position" integer DEFAULT 0 NOT NULL,
     "data" bytea NOT NULL,
     "mime" text NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "product_images_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade
   );

CREATE INDEX "product_images_product_idx" ON "product_images" ("product_id","position");

ALTER TABLE "product_images" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "sizes" text;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "size" text;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "terms_accepted_at" timestamp with time zone;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "privacy_accepted_at" timestamp with time zone;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "legal_version" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "marketing_opt_in" boolean DEFAULT false NOT NULL;

CREATE TABLE IF NOT EXISTS "rate_limits" ("key" text PRIMARY KEY, "count" integer NOT NULL DEFAULT 0, "reset_at" timestamp with time zone NOT NULL);
ALTER TABLE "rate_limits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "session_version" integer DEFAULT 0 NOT NULL;

ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;

INSERT INTO users (id,name,email,password_hash,role,is_owner) VALUES ('f95bf54a-0eac-442c-b57a-e1d15eae3e3f','Administrador','admin@doshi.co','$2a$10$ufoHyhrZQWkFBvs16nVuq.TDrisQMCjzeMLkO6rAjqqB.aPSPEevi','ADMIN',true) ON CONFLICT (email) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('80727e13-57ed-4aaa-981a-5717094e100e','Mugs','mugs','☕',0) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('229c0c08-1be6-43aa-9c47-f2c376bd3668','Camisetas','camisetas','👕',1) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('d8670358-bd28-4a2f-8691-2b6f4b9f7ffe','Pines','pines','📌',2) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('5316ccd9-ac67-4593-9f59-d9b2631a2f24','Botones','botones','🔘',3) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('906c6cef-81a7-4900-9817-f83e135cbba2','Llaveros','llaveros','🔑',4) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('9060f39f-afcf-4221-b2cf-5fcdbf790c4d','Stickers','stickers','🌟',5) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('613343b7-c56d-4a00-a660-615b7b8c7f36','Posters','posters','🖼️',6) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('cebe3c80-1792-4ca6-86a5-0dbd1b0ae853','Postales','postales','💌',7) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('2935a191-0315-4a2f-9a48-f283b5597c32','Mug Doshi Clásico','mug-doshi-clasico','Mug de cerámica de 11 oz con Doshi saludando. Apto para microondas y lavavajillas.',35000,20,(SELECT id FROM categories WHERE slug='mugs')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('197d8433-f5b8-4b41-985a-c62b3bf4aaec','Mug Doshi Dormilón','mug-doshi-dormilon','Mug de 11 oz con Doshi durmiendo sobre una nube morada.',38000,15,(SELECT id FROM categories WHERE slug='mugs')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('01740cba-2194-45df-8bd7-c0b3752fe01b','Camiseta Doshi Oversize','camiseta-doshi-oversize','Camiseta oversize 100% algodón, estampado frontal de Doshi. Tallas S a XL.',65000,25,(SELECT id FROM categories WHERE slug='camisetas')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('9bac7601-1942-42e7-8e41-657b82ca4fef','Camiseta Tamadoshi','camiseta-tamadoshi','Camiseta clásica con el Tamadoshi pixel art.',59000,18,(SELECT id FROM categories WHERE slug='camisetas')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('8025a97a-e783-4c62-b180-9b0239afa5d8','Pin Esmaltado Doshi','pin-esmaltado-doshi','Pin metálico esmaltado de 3 cm con broche de goma.',15000,50,(SELECT id FROM categories WHERE slug='pines')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('5caa80ae-9b36-4452-b8d2-a15300661c5b','Pin Doshi Corazón','pin-doshi-corazon','Pin esmaltado de Doshi abrazando un corazón.',15000,40,(SELECT id FROM categories WHERE slug='pines')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('b85e5e8b-6b2e-4d9e-8533-12cd929895c6','Set de Botones x4','set-de-botones-x4','Cuatro botones de 3.8 cm con diferentes caras de Doshi.',12000,60,(SELECT id FROM categories WHERE slug='botones')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('1d1dd25b-9c04-483d-9ae9-e8aad603328f','Llavero Acrílico Doshi','llavero-acrilico-doshi','Llavero acrílico doble cara de 5 cm.',14000,45,(SELECT id FROM categories WHERE slug='llaveros')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('23814477-f6a9-4987-bb38-9208a65d5a9f','Llavero Peluche Mini','llavero-peluche-mini','Mini peluche de Doshi con argolla para llaves o morral.',28000,12,(SELECT id FROM categories WHERE slug='llaveros')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('0b0574a5-20f9-4e9f-a9bb-3d88125e58ff','Pack Stickers Kawaii x10','pack-stickers-kawaii-x10','10 stickers vinilo resistentes al agua.',10000,100,(SELECT id FROM categories WHERE slug='stickers')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('0f075dd6-4750-4b62-84ae-46d577f60409','Sticker Holográfico','sticker-holografico','Sticker holográfico de Doshi, 7 cm.',4000,120,(SELECT id FROM categories WHERE slug='stickers')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('c45e7cd2-4444-483c-aeea-e69f2a7e2af7','Poster Doshi Galaxia A3','poster-doshi-galaxia-a3','Poster A3 en papel propalcote 200 g.',25000,30,(SELECT id FROM categories WHERE slug='posters')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('07c826a8-bee8-43d4-af21-bef98943380d','Set de Postales x5','set-de-postales-x5','Cinco postales ilustradas tamaño 10x15 cm.',15000,40,(SELECT id FROM categories WHERE slug='postales')) ON CONFLICT (slug) DO NOTHING;
