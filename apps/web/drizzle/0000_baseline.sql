DO $$
BEGIN
  CREATE TYPE "public"."commission_type" AS ENUM('DEFAULT', 'PERCENT', 'FIXED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  CREATE TYPE "public"."equipment_status" AS ENUM('IN_SERVICE', 'OUT_OF_SERVICE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  CREATE TYPE "public"."expense_type" AS ENUM('SOAP', 'WATER', 'ELECTRICITY', 'SALARY', 'ADVANCE', 'MAINTENANCE', 'OTHER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  CREATE TYPE "public"."payment_status" AS ENUM('UNPAID', 'CASH', 'MOMO', 'AIRTEL_MONEY', 'CREDIT', 'REMITTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  CREATE TYPE "public"."settlement_mode" AS ENUM('OWNER_CUT', 'PAY_AT_COUNTER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  CREATE TYPE "public"."user_role" AS ENUM('OWNER', 'MANAGER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  CREATE TYPE "public"."wash_status" AS ENUM('IN_PROGRESS', 'DONE', 'VOIDED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  CREATE TYPE "public"."worker_settlement_status" AS ENUM('PENDING', 'PAID', 'DEDUCTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "car_washes" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"default_settlement_mode" "settlement_mode" DEFAULT 'PAY_AT_COUNTER' NOT NULL,
	"enabled_payment_methods" text DEFAULT 'CASH,MOMO,AIRTEL_MONEY' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "equipment" (
	"id" text PRIMARY KEY NOT NULL,
	"car_wash_id" text NOT NULL,
	"name" text NOT NULL,
	"tracks_reading" boolean DEFAULT false NOT NULL,
	"reading_unit" text DEFAULT '' NOT NULL,
	"reading_decimals" integer DEFAULT 0 NOT NULL,
	"reading_value" integer,
	"status" "equipment_status" DEFAULT 'IN_SERVICE' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"updated_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "equipment_events" (
	"id" text PRIMARY KEY NOT NULL,
	"car_wash_id" text NOT NULL,
	"equipment_id" text NOT NULL,
	"status" "equipment_status" NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"reading_value" integer,
	"created_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "expenses" (
	"id" text PRIMARY KEY NOT NULL,
	"car_wash_id" text NOT NULL,
	"type" "expense_type" NOT NULL,
	"amount" integer NOT NULL,
	"worker_id" text,
	"note" text DEFAULT '' NOT NULL,
	"occurred_on" text NOT NULL,
	"settled_at" timestamp with time zone,
	"created_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"role" "user_role" DEFAULT 'OWNER' NOT NULL,
	"car_wash_id" text,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"car_wash_id" text NOT NULL,
	"name" text NOT NULL,
	"base_price" integer NOT NULL,
	"owner_cut_amount" integer NOT NULL,
	"worker_default_share" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicles" (
	"id" text PRIMARY KEY NOT NULL,
	"car_wash_id" text NOT NULL,
	"plate" text NOT NULL,
	"category_id" text,
	"visit_count" integer DEFAULT 0 NOT NULL,
	"last_visit_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wash_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"car_wash_id" text NOT NULL,
	"vehicle_id" text NOT NULL,
	"plate" text NOT NULL,
	"category_id" text,
	"category_name" text NOT NULL,
	"charged_amount" integer NOT NULL,
	"owner_expected_cut" integer NOT NULL,
	"settlement_mode" "settlement_mode" NOT NULL,
	"status" "wash_status" DEFAULT 'IN_PROGRESS' NOT NULL,
	"payment_status" "payment_status" DEFAULT 'UNPAID' NOT NULL,
	"remitted_at" timestamp with time zone,
	"notes" text DEFAULT '' NOT NULL,
	"created_by_user_id" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wash_workers" (
	"id" text PRIMARY KEY NOT NULL,
	"car_wash_id" text NOT NULL,
	"wash_job_id" text NOT NULL,
	"worker_id" text NOT NULL,
	"share_amount" integer NOT NULL,
	"settlement_status" "worker_settlement_status" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "workers" (
	"id" text PRIMARY KEY NOT NULL,
	"car_wash_id" text NOT NULL,
	"name" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"commission_type" "commission_type" DEFAULT 'DEFAULT' NOT NULL,
	"commission_value" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "equipment" ADD CONSTRAINT "equipment_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "equipment" ADD CONSTRAINT "equipment_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "equipment_events" ADD CONSTRAINT "equipment_events_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "equipment_events" ADD CONSTRAINT "equipment_events_equipment_id_equipment_id_fk" FOREIGN KEY ("equipment_id") REFERENCES "public"."equipment"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "equipment_events" ADD CONSTRAINT "equipment_events_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "expenses" ADD CONSTRAINT "expenses_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "expenses" ADD CONSTRAINT "expenses_worker_id_workers_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "user" ADD CONSTRAINT "user_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "vehicle_categories" ADD CONSTRAINT "vehicle_categories_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_category_id_vehicle_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."vehicle_categories"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "wash_jobs" ADD CONSTRAINT "wash_jobs_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "wash_jobs" ADD CONSTRAINT "wash_jobs_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "wash_jobs" ADD CONSTRAINT "wash_jobs_category_id_vehicle_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."vehicle_categories"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "wash_jobs" ADD CONSTRAINT "wash_jobs_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "wash_workers" ADD CONSTRAINT "wash_workers_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "wash_workers" ADD CONSTRAINT "wash_workers_wash_job_id_wash_jobs_id_fk" FOREIGN KEY ("wash_job_id") REFERENCES "public"."wash_jobs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "wash_workers" ADD CONSTRAINT "wash_workers_worker_id_workers_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "workers" ADD CONSTRAINT "workers_car_wash_id_car_washes_id_fk" FOREIGN KEY ("car_wash_id") REFERENCES "public"."car_washes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_user_id_idx" ON "account" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "equipment_car_wash_id_idx" ON "equipment" USING btree ("car_wash_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "equipment_car_wash_active_idx" ON "equipment" USING btree ("car_wash_id","is_active");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "equipment_events_car_wash_id_idx" ON "equipment_events" USING btree ("car_wash_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "equipment_events_equipment_id_idx" ON "equipment_events" USING btree ("equipment_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "equipment_events_equipment_created_idx" ON "equipment_events" USING btree ("equipment_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "expenses_car_wash_date_idx" ON "expenses" USING btree ("car_wash_id","occurred_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "expenses_worker_id_idx" ON "expenses" USING btree ("worker_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "session_user_id_idx" ON "session" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_car_wash_id_idx" ON "user" USING btree ("car_wash_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_categories_car_wash_id_idx" ON "vehicle_categories" USING btree ("car_wash_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_categories_car_wash_name_idx" ON "vehicle_categories" USING btree ("car_wash_id","name");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "vehicles_car_wash_plate_idx" ON "vehicles" USING btree ("car_wash_id","plate");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicles_plate_idx" ON "vehicles" USING btree ("plate");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wash_jobs_car_wash_started_idx" ON "wash_jobs" USING btree ("car_wash_id","started_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wash_jobs_car_wash_status_idx" ON "wash_jobs" USING btree ("car_wash_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wash_jobs_car_wash_payment_idx" ON "wash_jobs" USING btree ("car_wash_id","payment_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wash_jobs_vehicle_id_idx" ON "wash_jobs" USING btree ("vehicle_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "wash_workers_job_worker_idx" ON "wash_workers" USING btree ("wash_job_id","worker_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wash_workers_car_wash_id_idx" ON "wash_workers" USING btree ("car_wash_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wash_workers_worker_id_idx" ON "wash_workers" USING btree ("worker_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workers_car_wash_id_idx" ON "workers" USING btree ("car_wash_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workers_car_wash_active_idx" ON "workers" USING btree ("car_wash_id","is_active");
--> statement-breakpoint
ALTER TABLE "car_washes" ADD COLUMN IF NOT EXISTS "enabled_payment_methods" text DEFAULT 'CASH,MOMO,AIRTEL_MONEY' NOT NULL;
