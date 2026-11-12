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

ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;

INSERT INTO users (id,name,email,password_hash,role,is_owner) VALUES ('dd0189de-7838-4b23-8b0a-45c9f5c9cda1','Administrador','admin@doshi.co','$2a$10$7Zg88gjqhoHZBNC0oLZlPuhugcdV5lai1ArZlRKDSkzwKqKKc/QsW','ADMIN',true) ON CONFLICT (email) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('9c478672-4a45-42f5-91ce-48389827f55e','Mugs','mugs','☕',0) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('71ff31be-68eb-4978-8e0c-5873ad4030d9','Camisetas','camisetas','👕',1) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('0115c249-e76a-48eb-a494-accd254c530a','Pines','pines','📌',2) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('e396752b-0f58-4714-92d4-f4f7ad54e0e9','Botones','botones','🔘',3) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('398ad629-82fb-41b2-b255-429ab08fa27c','Llaveros','llaveros','🔑',4) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('97b70376-7745-431b-bdd9-f43d1d3514c2','Stickers','stickers','🌟',5) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('a881c0ce-90e6-4e54-9db2-4a2a5b6e1668','Posters','posters','🖼️',6) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (id,name,slug,emoji,position) VALUES ('42c28afd-2780-4ebe-a1da-8bb33a4fd341','Postales','postales','💌',7) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('fba59a6c-d8c8-4aae-9a1b-1c0d5e005b4f','Mug Doshi Clásico','mug-doshi-clasico','Mug de cerámica de 11 oz con Doshi saludando. Apto para microondas y lavavajillas.',35000,20,(SELECT id FROM categories WHERE slug='mugs')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('13243339-c0b0-4431-ad25-111bc157d86a','Mug Doshi Dormilón','mug-doshi-dormilon','Mug de 11 oz con Doshi durmiendo sobre una nube morada.',38000,15,(SELECT id FROM categories WHERE slug='mugs')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('f59b9ab2-2e19-4499-ad55-97e294f92bbc','Camiseta Doshi Oversize','camiseta-doshi-oversize','Camiseta oversize 100% algodón, estampado frontal de Doshi. Tallas S a XL.',65000,25,(SELECT id FROM categories WHERE slug='camisetas')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('20ba9a1e-48a7-40d4-b8b3-d6971a57410f','Camiseta Tamadoshi','camiseta-tamadoshi','Camiseta clásica con el Tamadoshi pixel art.',59000,18,(SELECT id FROM categories WHERE slug='camisetas')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('82d13188-5af8-4408-aea9-04ae91485790','Pin Esmaltado Doshi','pin-esmaltado-doshi','Pin metálico esmaltado de 3 cm con broche de goma.',15000,50,(SELECT id FROM categories WHERE slug='pines')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('aaa46e08-0f5c-4aca-9a6c-8afc2c6c8d8d','Pin Doshi Corazón','pin-doshi-corazon','Pin esmaltado de Doshi abrazando un corazón.',15000,40,(SELECT id FROM categories WHERE slug='pines')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('9888a457-c51d-4cda-a9f2-c7d7684d2026','Set de Botones x4','set-de-botones-x4','Cuatro botones de 3.8 cm con diferentes caras de Doshi.',12000,60,(SELECT id FROM categories WHERE slug='botones')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('d9bdaf49-fb2f-4a68-a287-cbbf431e9fc7','Llavero Acrílico Doshi','llavero-acrilico-doshi','Llavero acrílico doble cara de 5 cm.',14000,45,(SELECT id FROM categories WHERE slug='llaveros')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('bee44326-69b5-4d23-9089-825a95ef6c87','Llavero Peluche Mini','llavero-peluche-mini','Mini peluche de Doshi con argolla para llaves o morral.',28000,12,(SELECT id FROM categories WHERE slug='llaveros')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('f84be0f4-1857-4722-8382-198014617a7e','Pack Stickers Kawaii x10','pack-stickers-kawaii-x10','10 stickers vinilo resistentes al agua.',10000,100,(SELECT id FROM categories WHERE slug='stickers')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('4dbba0dd-bd54-436d-9491-a84c2b241a61','Sticker Holográfico','sticker-holografico','Sticker holográfico de Doshi, 7 cm.',4000,120,(SELECT id FROM categories WHERE slug='stickers')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('56b1476d-3b0e-4aec-914c-8c62f0be33ac','Poster Doshi Galaxia A3','poster-doshi-galaxia-a3','Poster A3 en papel propalcote 200 g.',25000,30,(SELECT id FROM categories WHERE slug='posters')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO products (id,name,slug,description,price,stock,category_id) VALUES ('41f25adb-3fa7-4980-8b43-11da88d110f8','Set de Postales x5','set-de-postales-x5','Cinco postales ilustradas tamaño 10x15 cm.',15000,40,(SELECT id FROM categories WHERE slug='postales')) ON CONFLICT (slug) DO NOTHING;
