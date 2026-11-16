ALTER TABLE "orders" ADD COLUMN "discount" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "coupon_code" text;
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TABLE "agent_conversations" (
     "id" text PRIMARY KEY NOT NULL,
     "admin_id" text,
     "title" text DEFAULT 'Nueva conversación' NOT NULL,
     "created_at" timestamp with time zone DEFAULT now() NOT NULL,
     "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
     CONSTRAINT "agent_conversations_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE cascade
   );
--> statement-breakpoint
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
--> statement-breakpoint
CREATE INDEX "agent_msg_conv_idx" ON "agent_messages" ("conversation_id","created_at");
--> statement-breakpoint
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
--> statement-breakpoint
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
--> statement-breakpoint
CREATE INDEX "agent_runs_created_idx" ON "agent_runs" ("created_at");
--> statement-breakpoint
ALTER TABLE "coupons" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "agent_conversations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "agent_messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "agent_actions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "agent_runs" ENABLE ROW LEVEL SECURITY;
