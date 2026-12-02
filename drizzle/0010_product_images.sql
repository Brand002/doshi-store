CREATE TABLE "product_images" (
     "id" text PRIMARY KEY NOT NULL,
     "product_id" text NOT NULL,
     "position" integer DEFAULT 0 NOT NULL,
     "data" bytea NOT NULL,
     "mime" text NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "product_images_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade
   );
--> statement-breakpoint
CREATE INDEX "product_images_product_idx" ON "product_images" ("product_id","position");
--> statement-breakpoint
ALTER TABLE "product_images" ENABLE ROW LEVEL SECURITY;
