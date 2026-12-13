ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "size_weights" jsonb;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "extras" jsonb;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "firma" boolean DEFAULT false NOT NULL;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "dedicatoria" text;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "extras_price" integer DEFAULT 0 NOT NULL;
