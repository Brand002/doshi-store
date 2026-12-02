ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "sizes" text;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "size" text;
