DO $$ BEGIN
  CREATE TYPE "public"."vehicle_size_category" AS ENUM('SMALL', 'MIDDLE', 'BIG');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "make" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "model" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "size_category" "vehicle_size_category";
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "typical_capacity_or_body" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_categories" ADD COLUMN IF NOT EXISTS "vehicle_type" text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_categories_car_wash_size_idx" ON "vehicle_categories" USING btree ("car_wash_id","size_category");
--> statement-breakpoint
UPDATE "vehicle_categories"
SET "size_category" = 'SMALL'
WHERE "size_category" IS NULL AND LOWER("name") = 'small car';
--> statement-breakpoint
UPDATE "vehicle_categories"
SET "size_category" = 'MIDDLE'
WHERE "size_category" IS NULL AND LOWER("name") = 'suv';
--> statement-breakpoint
UPDATE "vehicle_categories"
SET "size_category" = 'BIG'
WHERE "size_category" IS NULL AND LOWER("name") = 'big truck';
--> statement-breakpoint
WITH seed_catalog (
  "name",
  "make",
  "model",
  "size_category",
  "typical_capacity_or_body",
  "vehicle_type",
  "default_allows_simonize"
) AS (
  VALUES
    -- SMALL (25)
    ('Toyota Corolla', 'Toyota', 'Corolla', 'SMALL'::"vehicle_size_category", 'Sedan / Hatchback', 'Passenger Car', true),
    ('Toyota Vitz', 'Toyota', 'Vitz', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Toyota Prius', 'Toyota', 'Prius', 'SMALL'::"vehicle_size_category", 'Hybrid Hatchback', 'Passenger Car', true),
    ('Toyota Aqua', 'Toyota', 'Aqua', 'SMALL'::"vehicle_size_category", 'Hybrid Hatchback', 'Passenger Car', true),
    ('Toyota Auris', 'Toyota', 'Auris', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Toyota Premio', 'Toyota', 'Premio', 'SMALL'::"vehicle_size_category", 'Sedan', 'Passenger Car', true),
    ('Toyota Carina', 'Toyota', 'Carina', 'SMALL'::"vehicle_size_category", 'Sedan', 'Passenger Car', true),
    ('Hyundai Grand i10', 'Hyundai', 'Grand i10', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Hyundai i10', 'Hyundai', 'i10', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Hyundai i20', 'Hyundai', 'i20', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Hyundai Accent', 'Hyundai', 'Accent', 'SMALL'::"vehicle_size_category", 'Sedan', 'Passenger Car', true),
    ('Suzuki Swift', 'Suzuki', 'Swift', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Suzuki Alto', 'Suzuki', 'Alto', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Suzuki Dzire', 'Suzuki', 'Dzire', 'SMALL'::"vehicle_size_category", 'Sedan', 'Passenger Car', true),
    ('Volkswagen Polo / Polo Vivo', 'Volkswagen', 'Polo / Polo Vivo', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Volkswagen Golf', 'Volkswagen', 'Golf', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Volkswagen e-Golf', 'Volkswagen', 'e-Golf', 'SMALL'::"vehicle_size_category", 'Electric Hatchback', 'Passenger EV', true),
    ('Honda Fit', 'Honda', 'Fit', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Kia Picanto', 'Kia', 'Picanto', 'SMALL'::"vehicle_size_category", 'Hatchback', 'Passenger Car', true),
    ('Kia Rio', 'Kia', 'Rio', 'SMALL'::"vehicle_size_category", 'Hatchback / Sedan', 'Passenger Car', true),
    ('Mercedes-Benz C-Class', 'Mercedes-Benz', 'C-Class', 'SMALL'::"vehicle_size_category", 'Sedan', 'Passenger Car', true),
    ('Mercedes-Benz E-Class', 'Mercedes-Benz', 'E-Class', 'SMALL'::"vehicle_size_category", 'Sedan', 'Passenger Car', true),
    ('Nissan Leaf', 'Nissan', 'Leaf', 'SMALL'::"vehicle_size_category", 'Electric Hatchback', 'Passenger EV', true),
    ('Leapmotor T03', 'Leapmotor', 'T03', 'SMALL'::"vehicle_size_category", 'Electric Hatchback', 'Passenger EV', true),
    ('BYD Dolphin / Seagull', 'BYD', 'Dolphin / Seagull', 'SMALL'::"vehicle_size_category", 'Electric Hatchback', 'Passenger EV', true),
    -- MIDDLE (38)
    ('Toyota RAV4', 'Toyota', 'RAV4', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Toyota Land Cruiser Prado', 'Toyota', 'Land Cruiser Prado', 'MIDDLE'::"vehicle_size_category", 'Full-size SUV', 'SUV', true),
    ('Toyota Land Cruiser V8 / 300', 'Toyota', 'Land Cruiser V8 / 300', 'MIDDLE'::"vehicle_size_category", 'Full-size SUV', 'SUV', true),
    ('Toyota Harrier', 'Toyota', 'Harrier', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Toyota Corolla Cross', 'Toyota', 'Corolla Cross', 'MIDDLE'::"vehicle_size_category", 'Compact SUV', 'SUV', true),
    ('Toyota Rush', 'Toyota', 'Rush', 'MIDDLE'::"vehicle_size_category", 'Compact SUV', 'SUV', true),
    ('Toyota Highlander', 'Toyota', 'Highlander', 'MIDDLE'::"vehicle_size_category", 'Mid-size SUV', 'SUV', true),
    ('Toyota Hilux', 'Toyota', 'Hilux', 'MIDDLE'::"vehicle_size_category", 'Pickup Truck', 'Pickup', true),
    ('Toyota Hiace', 'Toyota', 'Hiace', 'MIDDLE'::"vehicle_size_category", 'Minibus / Van', 'Van / Matatu', true),
    ('Toyota Noah / Voxy', 'Toyota', 'Noah / Voxy', 'MIDDLE'::"vehicle_size_category", 'MPV / Minivan', 'Van', true),
    ('Toyota Coaster', 'Toyota', 'Coaster', 'MIDDLE'::"vehicle_size_category", 'Minibus', 'Bus / Van', false),
    ('Hyundai Tucson', 'Hyundai', 'Tucson', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Hyundai Santa Fe', 'Hyundai', 'Santa Fe', 'MIDDLE'::"vehicle_size_category", 'Mid-size SUV', 'SUV', true),
    ('Hyundai Creta', 'Hyundai', 'Creta', 'MIDDLE'::"vehicle_size_category", 'Compact SUV', 'SUV', true),
    ('Hyundai Kona', 'Hyundai', 'Kona', 'MIDDLE'::"vehicle_size_category", 'Compact SUV', 'SUV', true),
    ('Nissan X-Trail', 'Nissan', 'X-Trail', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Nissan Qashqai', 'Nissan', 'Qashqai', 'MIDDLE'::"vehicle_size_category", 'Compact SUV', 'SUV', true),
    ('Nissan Juke', 'Nissan', 'Juke', 'MIDDLE'::"vehicle_size_category", 'Compact SUV', 'SUV', true),
    ('Nissan Patrol', 'Nissan', 'Patrol', 'MIDDLE'::"vehicle_size_category", 'Full-size SUV', 'SUV', true),
    ('Nissan Hardbody (NP300)', 'Nissan', 'Hardbody (NP300)', 'MIDDLE'::"vehicle_size_category", 'Pickup Truck', 'Pickup', true),
    ('Nissan Navara', 'Nissan', 'Navara', 'MIDDLE'::"vehicle_size_category", 'Pickup Truck', 'Pickup', true),
    ('Kia Sportage', 'Kia', 'Sportage', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Kia Sorento', 'Kia', 'Sorento', 'MIDDLE'::"vehicle_size_category", 'Mid-size SUV', 'SUV', true),
    ('Kia EV6', 'Kia', 'EV6', 'MIDDLE'::"vehicle_size_category", 'Electric Crossover', 'SUV EV', true),
    ('Mazda CX-5', 'Mazda', 'CX-5', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Subaru Forester', 'Subaru', 'Forester', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Mitsubishi Pajero', 'Mitsubishi', 'Pajero', 'MIDDLE'::"vehicle_size_category", 'Full-size SUV', 'SUV', true),
    ('Mitsubishi Outlander', 'Mitsubishi', 'Outlander', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Mitsubishi L200', 'Mitsubishi', 'L200', 'MIDDLE'::"vehicle_size_category", 'Pickup Truck', 'Pickup', true),
    ('Honda CR-V', 'Honda', 'CR-V', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Honda Vezel', 'Honda', 'Vezel', 'MIDDLE'::"vehicle_size_category", 'Compact SUV', 'SUV', true),
    ('Land Rover Discovery Sport', 'Land Rover', 'Discovery Sport', 'MIDDLE'::"vehicle_size_category", 'SUV', 'SUV', true),
    ('Land Rover Range Rover Sport', 'Land Rover', 'Range Rover Sport', 'MIDDLE'::"vehicle_size_category", 'Full-size SUV', 'SUV', true),
    ('Mercedes-Benz G-Class', 'Mercedes-Benz', 'G-Class', 'MIDDLE'::"vehicle_size_category", 'Full-size SUV', 'SUV', true),
    ('Volkswagen Tiguan', 'Volkswagen', 'Tiguan', 'MIDDLE'::"vehicle_size_category", 'SUV / Crossover', 'SUV', true),
    ('Volkswagen Teramont', 'Volkswagen', 'Teramont', 'MIDDLE'::"vehicle_size_category", 'Full-size SUV', 'SUV', true),
    ('Ford Ranger', 'Ford', 'Ranger', 'MIDDLE'::"vehicle_size_category", 'Pickup Truck', 'Pickup', true),
    ('Isuzu D-Max', 'Isuzu', 'D-Max', 'MIDDLE'::"vehicle_size_category", 'Pickup Truck', 'Pickup', true),
    -- BIG (38)
    ('Isuzu N-Series (NKR/NPR/NQR)', 'Isuzu', 'N-Series (NKR/NPR/NQR)', 'BIG'::"vehicle_size_category", '3-8 ton', 'Light Truck / Box / Tipper', false),
    ('Isuzu Q-Series', 'Isuzu', 'Q-Series', 'BIG'::"vehicle_size_category", '4-5 ton', 'Light Truck / Delivery', false),
    ('Mitsubishi Fuso Canter', 'Mitsubishi Fuso', 'Canter', 'BIG'::"vehicle_size_category", '3-5 ton', 'Light Truck / Tipper', false),
    ('Toyota Dyna', 'Toyota', 'Dyna', 'BIG'::"vehicle_size_category", '2-4 ton', 'Light Truck / Flatbed', false),
    ('Forland L5 / L5e / L7', 'Forland', 'L5 / L5e / L7', 'BIG'::"vehicle_size_category", '3-5 ton', 'Light Truck / Tipper', false),
    ('Forland T5e / T6', 'Forland', 'T5e / T6', 'BIG'::"vehicle_size_category", '1-3 ton', 'Mini Truck / Delivery', false),
    ('FAW Tiger V', 'FAW', 'Tiger V', 'BIG'::"vehicle_size_category", '3-6 ton', 'Light Truck / Box', false),
    ('Sinotruk HOWO Light Duty', 'Sinotruk', 'HOWO Light Duty', 'BIG'::"vehicle_size_category", '4-8 ton', 'Light Truck / Box', false),
    ('Isuzu F-Series (FRR/FSR/FVR/FVZ)', 'Isuzu', 'F-Series (FRR/FSR/FVR/FVZ)', 'BIG'::"vehicle_size_category", '10-25 ton', 'Medium Truck / Cargo / Tipper', false),
    ('Mitsubishi Fuso Fighter', 'Mitsubishi Fuso', 'Fighter', 'BIG'::"vehicle_size_category", '10-16 ton', 'Medium Truck / Flatbed', false),
    ('Hino 500 Series', 'Hino', '500 Series', 'BIG'::"vehicle_size_category", '10-18 ton', 'Medium Truck / Cargo', false),
    ('Chenglong M3 (4x2)', 'Chenglong', 'M3 (4x2)', 'BIG'::"vehicle_size_category", '10-15 ton', 'Inter-city Cargo / Box', false),
    ('Mercedes-Benz Atego / Axor', 'Mercedes-Benz', 'Atego / Axor', 'BIG'::"vehicle_size_category", '10-18 ton', 'Medium Truck / Box', false),
    ('Forland M5 / S1 (Electric)', 'Forland', 'M5 / S1 (Electric)', 'BIG'::"vehicle_size_category", '8-15 ton', 'Electric Cargo Truck', false),
    ('Sinotruk HOWO 6x4 Tipper', 'Sinotruk', 'HOWO 6x4 Tipper', 'BIG'::"vehicle_size_category", '25-30 ton', 'Heavy Dump / Tipper', false),
    ('Sinotruk HOWO 8x4 TX Tipper', 'Sinotruk', 'HOWO 8x4 TX Tipper', 'BIG'::"vehicle_size_category", '30-40 ton', 'Heavy Dump / Tipper', false),
    ('Shacman F3000 6x4 Dump', 'Shacman', 'F3000 6x4 Dump', 'BIG'::"vehicle_size_category", '25-30 ton', 'Heavy Dump / Tipper', false),
    ('Shacman F3000 8x4 Dump', 'Shacman', 'F3000 8x4 Dump', 'BIG'::"vehicle_size_category", '30-40 ton', 'Heavy Dump / Tipper', false),
    ('Shacman X5000E 6x4 Electric Dump', 'Shacman', 'X5000E 6x4 Electric Dump', 'BIG'::"vehicle_size_category", '25-30 ton', 'Electric Dump Truck', false),
    ('Mercedes-Benz Actros (Tipper/Rigid)', 'Mercedes-Benz', 'Actros (Tipper/Rigid)', 'BIG'::"vehicle_size_category", '25-40 ton', 'Heavy Dump / Cargo', false),
    ('Isuzu C & E Series (CXZ/CYZ)', 'Isuzu', 'C & E Series (CXZ/CYZ)', 'BIG'::"vehicle_size_category", '33-41 ton', 'Heavy Tipper / Cargo', false),
    ('FAW J6P / JH6 Tipper', 'FAW', 'J6P / JH6 Tipper', 'BIG'::"vehicle_size_category", '25-35 ton', 'Heavy Dump / Tipper', false),
    ('Foton Auman EST Tipper', 'Foton', 'Auman EST Tipper', 'BIG'::"vehicle_size_category", '25-35 ton', 'Heavy Dump / Tipper', false),
    ('Shacman H3000 6x4 Tractor Head', 'Shacman', 'H3000 6x4 Tractor Head', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('Shacman F3000S 6x4 Tractor Head', 'Shacman', 'F3000S 6x4 Tractor Head', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('Sinotruk HOWO A7 / T7H Tractor', 'Sinotruk', 'HOWO A7 / T7H Tractor', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('Mercedes-Benz Actros Tractor Head', 'Mercedes-Benz', 'Actros Tractor Head', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('Volvo FH / FMX Tractor', 'Volvo', 'FH / FMX Tractor', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('Scania R-Series / G-Series', 'Scania', 'R-Series / G-Series', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('MAN TGS / TGX Tractor', 'MAN', 'TGS / TGX Tractor', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('FAW J6P / JH6 Tractor', 'FAW', 'J6P / JH6 Tractor', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('Foton Auman Tractor Head', 'Foton', 'Auman Tractor Head', 'BIG'::"vehicle_size_category", '40+ ton GCW', 'Semi-Trailer / Tractor', false),
    ('Sinotruk HOWO Concrete Mixer', 'Sinotruk', 'HOWO Concrete Mixer', 'BIG'::"vehicle_size_category", '8-12 cbm', 'Concrete Mixer', false),
    ('Shacman F3000 Concrete Mixer', 'Shacman', 'F3000 Concrete Mixer', 'BIG'::"vehicle_size_category", '8-12 cbm', 'Concrete Mixer', false),
    ('Sinotruk HOWO Fuel / Water Tanker', 'Sinotruk', 'HOWO Fuel / Water Tanker', 'BIG'::"vehicle_size_category", '15,000-30,000 L', 'Tanker', false),
    ('Shacman F3000 Fuel / Water Tanker', 'Shacman', 'F3000 Fuel / Water Tanker', 'BIG'::"vehicle_size_category", '15,000-30,000 L', 'Tanker', false),
    ('Isuzu F-Series Water/Fuel Bowser', 'Isuzu', 'F-Series Water/Fuel Bowser', 'BIG'::"vehicle_size_category", '10,000-15,000 L', 'Tanker', false),
    ('Forland H7 Garbage Compactor', 'Forland', 'H7 Garbage Compactor', 'BIG'::"vehicle_size_category", 'Municipal', 'Compactor / Waste', false)
),
tier_defaults (
  "size_category",
  "base_price",
  "owner_cut_amount",
  "worker_default_share",
  "cleaning_price",
  "cleaning_owner_cut",
  "cleaning_worker_share",
  "allows_simonize"
) AS (
  VALUES
    ('SMALL'::"vehicle_size_category", 4000, 2000, 2000, 3000, 1500, 1500, true),
    ('MIDDLE'::"vehicle_size_category", 5000, 2500, 2500, 4000, 2000, 2000, true),
    ('BIG'::"vehicle_size_category", 8000, 4000, 4000, 6000, 3000, 3000, false)
)
INSERT INTO "vehicle_categories" (
  "id",
  "car_wash_id",
  "name",
  "make",
  "model",
  "size_category",
  "typical_capacity_or_body",
  "vehicle_type",
  "base_price",
  "owner_cut_amount",
  "worker_default_share",
  "cleaning_price",
  "cleaning_owner_cut",
  "cleaning_worker_share",
  "allows_simonize",
  "is_active"
)
SELECT
  md5(cw."id" || ':' || sc."name"),
  cw."id",
  sc."name",
  sc."make",
  sc."model",
  sc."size_category",
  sc."typical_capacity_or_body",
  sc."vehicle_type",
  COALESCE(tier."base_price", td."base_price"),
  COALESCE(tier."owner_cut_amount", td."owner_cut_amount"),
  COALESCE(tier."worker_default_share", td."worker_default_share"),
  COALESCE(tier."cleaning_price", td."cleaning_price"),
  COALESCE(tier."cleaning_owner_cut", td."cleaning_owner_cut"),
  COALESCE(tier."cleaning_worker_share", td."cleaning_worker_share"),
  CASE
    WHEN sc."default_allows_simonize" THEN COALESCE(tier."allows_simonize", td."allows_simonize")
    ELSE false
  END,
  true
FROM "car_washes" AS cw
CROSS JOIN seed_catalog AS sc
INNER JOIN tier_defaults AS td ON td."size_category" = sc."size_category"
LEFT JOIN "vehicle_categories" AS tier
  ON tier."car_wash_id" = cw."id"
  AND tier."is_active" = true
  AND LOWER(tier."name") = CASE sc."size_category"
    WHEN 'SMALL' THEN 'small car'
    WHEN 'MIDDLE' THEN 'suv'
    WHEN 'BIG' THEN 'big truck'
  END
ON CONFLICT ("car_wash_id", "name") DO UPDATE SET
  "make" = CASE WHEN "vehicle_categories"."make" = '' THEN EXCLUDED."make" ELSE "vehicle_categories"."make" END,
  "model" = CASE WHEN "vehicle_categories"."model" = '' THEN EXCLUDED."model" ELSE "vehicle_categories"."model" END,
  "size_category" = COALESCE("vehicle_categories"."size_category", EXCLUDED."size_category"),
  "typical_capacity_or_body" = CASE WHEN "vehicle_categories"."typical_capacity_or_body" = '' THEN EXCLUDED."typical_capacity_or_body" ELSE "vehicle_categories"."typical_capacity_or_body" END,
  "vehicle_type" = CASE WHEN "vehicle_categories"."vehicle_type" = '' THEN EXCLUDED."vehicle_type" ELSE "vehicle_categories"."vehicle_type" END;
