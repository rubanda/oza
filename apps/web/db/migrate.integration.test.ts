import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { db } from "@/db"
import { runMigrations } from "@/db/migrate"
import {
  carWashes,
  vehicleCategories,
  vehicles,
  washJobs,
  washWorkers,
  workers,
} from "@/db/schema"

const carWashId = "test-migrate-car-wash"
const workerId = "test-migrate-worker"
const categoryId = "test-migrate-category"
const vehicleId = "test-migrate-vehicle"
const washJobId = "test-migrate-wash"

async function cleanup() {
  await db.delete(washWorkers).where(eq(washWorkers.carWashId, carWashId))
  await db.delete(washJobs).where(eq(washJobs.carWashId, carWashId))
  await db.delete(vehicles).where(eq(vehicles.carWashId, carWashId))
  await db
    .delete(vehicleCategories)
    .where(eq(vehicleCategories.carWashId, carWashId))
  await db.delete(workers).where(eq(workers.carWashId, carWashId))
  await db.delete(carWashes).where(eq(carWashes.id, carWashId))
}

describe("database migrations", () => {
  beforeAll(async () => {
    await runMigrations()
    await cleanup()
  })

  afterAll(async () => {
    await cleanup()
  })

  it("applies twice against an already-created schema", async () => {
    await expect(runMigrations()).resolves.toEqual({ skipped: false })
    await expect(runMigrations()).resolves.toEqual({ skipped: false })
  })

  it("repairs mismatched owner cuts and stays idempotent", async () => {
    await db.insert(carWashes).values({
      id: carWashId,
      name: "Migrate Test Wash",
      location: "Kigali",
    })
    await db.insert(workers).values({
      id: workerId,
      carWashId,
      name: "Percent Worker",
      commissionType: "PERCENT",
      commissionValue: 40,
    })
    await db.insert(vehicleCategories).values({
      id: categoryId,
      carWashId,
      name: "Small Car",
      basePrice: 3000,
      ownerCutAmount: 1500,
      workerDefaultShare: 1500,
    })
    await db.insert(vehicles).values({
      id: vehicleId,
      carWashId,
      plate: "TESTMIGRATE1",
      categoryId,
    })
    await db.insert(washJobs).values({
      id: washJobId,
      carWashId,
      vehicleId,
      plate: "TESTMIGRATE1",
      categoryId,
      categoryName: "Small Car",
      chargedAmount: 3000,
      ownerExpectedCut: 1500,
      settlementMode: "OWNER_CUT",
      status: "DONE",
      paymentStatus: "CASH",
    })
    await db.insert(washWorkers).values({
      id: "test-migrate-assignment",
      carWashId,
      washJobId,
      workerId,
      shareAmount: 1200,
    })

    const { readFile } = await import("node:fs/promises")
    const { Pool } = await import("pg")
    const sql = await readFile(
      new URL("../drizzle/0001_legacy_owner_cut_backfill.sql", import.meta.url),
      "utf8"
    )
    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    await pool.query(sql)
    await pool.query(sql)
    await pool.end()

    const [job] = await db
      .select({ ownerExpectedCut: washJobs.ownerExpectedCut })
      .from(washJobs)
      .where(eq(washJobs.id, washJobId))

    expect(job?.ownerExpectedCut).toBe(1800)
  })

  it("seeds all 101 vehicle catalog entries with extra columns idempotently", async () => {
    const catalogSql = await (
      await import("node:fs/promises")
    ).readFile(
      new URL("../drizzle/0004_vehicle_catalog_columns.sql", import.meta.url),
      "utf8"
    )
    const { Pool } = await import("pg")
    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    const statements = catalogSql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean)

    for (const stmt of statements) {
      await pool.query(stmt)
    }
    for (const stmt of statements) {
      await pool.query(stmt)
    }
    await pool.end()

    const rows = await db
      .select()
      .from(vehicleCategories)
      .where(eq(vehicleCategories.carWashId, carWashId))

    // 1 generic "Small Car" created in the previous test + 101 catalog rows
    expect(rows.length).toBe(102)

    const smallCar = rows.find((row) => row.name === "Small Car")
    expect(smallCar?.sizeCategory).toBe("SMALL")

    const corolla = rows.find((row) => row.name === "Toyota Corolla")
    expect(corolla?.make).toBe("Toyota")
    expect(corolla?.model).toBe("Corolla")
    expect(corolla?.sizeCategory).toBe("SMALL")
    expect(corolla?.typicalCapacityOrBody).toBe("Sedan / Hatchback")
    expect(corolla?.vehicleType).toBe("Passenger Car")
    // Inherits existing Small Car price (3000)
    expect(corolla?.basePrice).toBe(3000)

    const coaster = rows.find((row) => row.name === "Toyota Coaster")
    expect(coaster?.allowsSimonize).toBe(false)

    const tanker = rows.find(
      (row) => row.name === "Sinotruk HOWO Fuel / Water Tanker"
    )
    expect(tanker?.typicalCapacityOrBody).toBe("15,000-30,000 L")
    expect(tanker?.allowsSimonize).toBe(false)
  }, 20000)
})
