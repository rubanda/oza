ALTER TABLE "expenses" ADD COLUMN IF NOT EXISTS "custom_name" text DEFAULT '' NOT NULL;
