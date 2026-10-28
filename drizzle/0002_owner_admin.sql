ALTER TABLE "users" ADD COLUMN "is_owner" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "users" SET "is_owner" = true WHERE "email" = 'admin@doshi.co';