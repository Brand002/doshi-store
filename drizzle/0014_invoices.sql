CREATE SEQUENCE IF NOT EXISTS "invoice_seq";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "invoices" (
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
);
--> statement-breakpoint
ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;
