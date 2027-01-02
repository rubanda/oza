ALTER TABLE "wash_jobs" ADD COLUMN IF NOT EXISTS "customer_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "wash_jobs" ADD COLUMN IF NOT EXISTS "customer_phone" text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Soft-deactivate unused near-duplicate catalog rows where a bare model name
-- (e.g. "Prius") coexists with a make+model entry (e.g. "Toyota Prius").
-- Existing washes keep their snapped category_name; only unused active rows are deactivated.
UPDATE "vehicle_categories" AS "dup"
SET
  "is_active" = false,
  "updated_at" = NOW()
FROM "vehicle_categories" AS "canonical"
WHERE
  "dup"."car_wash_id" = "canonical"."car_wash_id"
  AND "dup"."is_active" = true
  AND "canonical"."is_active" = true
  AND "dup"."id" <> "canonical"."id"
  AND "dup"."make" = ''
  AND "canonical"."make" <> ''
  AND lower(trim("dup"."name")) = lower(trim("canonical"."model"))
  AND NOT EXISTS (
    SELECT 1
    FROM "wash_jobs" AS "wj"
    WHERE "wj"."category_id" = "dup"."id"
  )
  AND NOT EXISTS (
    SELECT 1
    FROM "vehicles" AS "v"
    WHERE "v"."category_id" = "dup"."id"
  );
