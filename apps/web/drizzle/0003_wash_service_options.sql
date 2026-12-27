DO $$ BEGIN
  CREATE TYPE "public"."wash_service_type" AS ENUM('CLEANING', 'WASH');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "car_washes" ADD COLUMN IF NOT EXISTS "simonize_price" integer DEFAULT 1000 NOT NULL;
--> statement-breakpoint
ALTER TABLE "car_washes" ADD COLUMN IF NOT EXISTS "simonize_owner_cut" integer DEFAULT 500 NOT NULL;
--> statement-breakpoint
ALTER TABLE "car_washes" ADD COLUMN IF NOT EXISTS "simonize_worker_share" integer DEFAULT 500 NOT NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "cleaning_price" integer;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "cleaning_owner_cut" integer;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "cleaning_worker_share" integer;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "allows_simonize" boolean;
--> statement-breakpoint
UPDATE "vehicle_categories"
SET
  "cleaning_price" = CASE WHEN "base_price" >= 2000 THEN "base_price" - 1000 ELSE "base_price" END,
  "cleaning_owner_cut" = FLOOR((CASE WHEN "base_price" >= 2000 THEN "base_price" - 1000 ELSE "base_price" END) / 2),
  "cleaning_worker_share" = (CASE WHEN "base_price" >= 2000 THEN "base_price" - 1000 ELSE "base_price" END) - FLOOR((CASE WHEN "base_price" >= 2000 THEN "base_price" - 1000 ELSE "base_price" END) / 2)
WHERE "cleaning_price" IS NULL;
--> statement-breakpoint
UPDATE "vehicle_categories"
SET "allows_simonize" = NOT (
  LOWER("name") LIKE '%truck%'
  OR LOWER("name") LIKE '%fuso%'
  OR LOWER("name") LIKE '%coaster%'
  OR LOWER("name") LIKE '%bus%'
)
WHERE "allows_simonize" IS NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ALTER COLUMN "cleaning_price" SET DEFAULT 3000;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ALTER COLUMN "cleaning_price" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ALTER COLUMN "cleaning_owner_cut" SET DEFAULT 1500;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ALTER COLUMN "cleaning_owner_cut" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ALTER COLUMN "cleaning_worker_share" SET DEFAULT 1500;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ALTER COLUMN "cleaning_worker_share" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ALTER COLUMN "allows_simonize" SET DEFAULT true;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ALTER COLUMN "allows_simonize" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "wash_jobs" ADD COLUMN IF NOT EXISTS "service_type" "wash_service_type" DEFAULT 'WASH' NOT NULL;
--> statement-breakpoint
ALTER TABLE "wash_jobs" ADD COLUMN IF NOT EXISTS "simonize" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "wash_jobs" ADD COLUMN IF NOT EXISTS "simonize_price" integer DEFAULT 0 NOT NULL;
