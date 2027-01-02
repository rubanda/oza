CREATE TYPE "public"."settlement_period" AS ENUM('DAILY', 'WEEKLY', 'MONTHLY');--> statement-breakpoint
CREATE TYPE "public"."credit_wash_policy" AS ENUM('EXCLUDE_UNTIL_PAID', 'WORKER_RESPONSIBLE');--> statement-breakpoint
ALTER TABLE "car_washes" ADD COLUMN IF NOT EXISTS "settlement_period" "settlement_period" DEFAULT 'DAILY' NOT NULL;--> statement-breakpoint
ALTER TABLE "car_washes" ADD COLUMN IF NOT EXISTS "credit_wash_policy" "credit_wash_policy" DEFAULT 'EXCLUDE_UNTIL_PAID' NOT NULL;--> statement-breakpoint
ALTER TABLE "workers" ADD COLUMN IF NOT EXISTS "settlement_period" "settlement_period";
