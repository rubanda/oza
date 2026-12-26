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
})
