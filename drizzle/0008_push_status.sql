ALTER TABLE "push_subscriptions" ADD COLUMN "last_status" text;
--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD COLUMN "last_sent_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD COLUMN "last_ack_at" timestamp with time zone;
