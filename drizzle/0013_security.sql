CREATE TABLE IF NOT EXISTS "rate_limits" ("key" text PRIMARY KEY, "count" integer NOT NULL DEFAULT 0, "reset_at" timestamp with time zone NOT NULL);
ALTER TABLE "rate_limits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "session_version" integer DEFAULT 0 NOT NULL;
