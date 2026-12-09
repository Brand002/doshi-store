ALTER TYPE "order_status" ADD VALUE IF NOT EXISTS 'PAYMENT_REVIEW' AFTER 'PENDING_PAYMENT';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payment_proofs" (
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
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_proofs_order_idx" ON "payment_proofs" ("order_id");
--> statement-breakpoint
ALTER TABLE "payment_proofs" ENABLE ROW LEVEL SECURITY;
