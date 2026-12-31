import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const carWashId = "test-settle-car-wash"
const workerAId = "test-settle-worker-a"
const workerBId = "test-settle-worker-b"
const categoryId = "test-settle-category"
const vehicleId = "test-settle-vehicle"
const targetDate = "2026-12-20"
const otherDate = "2026-12-21"

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  refresh: vi.fn(),
  updateTag: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: () => unknown) => fn,
}))

vi.mock("@/lib/session", () => ({
  requireCarWashSession: async () => ({
    carWashId,
    isOwner: true,
    user: { id: "owner-settle-test" },
  }),
}))

import { settleWorker } from "@/actions/workers"
import { db } from "@/db"
import {
  carWashes,
  expenses,
  vehicleCategories,
  vehicles,
  washJobs,
  washWorkers,
  workers,
} from "@/db/schema"

async function cleanup() {
  await db.delete(washWorkers).where(eq(washWorkers.carWashId, carWashId))
  await db.delete(washJobs).where(eq(washJobs.carWashId, carWashId))
  await db.delete(expenses).where(eq(expenses.carWashId, carWashId))
  await db.delete(vehicles).where(eq(vehicles.carWashId, carWashId))
  await db
    .delete(vehicleCategories)
    .where(eq(vehicleCategories.carWashId, carWashId))
  await db.delete(workers).where(eq(workers.carWashId, carWashId))
  await db.delete(carWashes).where(eq(carWashes.id, carWashId))
}

describe("settleWorker", () => {
  beforeAll(async () => {
    await cleanup()
    await db.insert(carWashes).values({
      id: carWashId,
      name: "Settle Test Wash",
      location: "Kigali",
      // Collected customer payments should remit; unpaid/credit are excluded by default.
      creditWashPolicy: "EXCLUDE_UNTIL_PAID",
    })
    await db.insert(workers).values([
      { id: workerAId, carWashId, name: "Worker A" },
      { id: workerBId, carWashId, name: "Worker B" },
    ])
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
      plate: "TESTSETTLE1",
      categoryId,
    })

    await db.insert(washJobs).values([
      {
        id: "settle-job-owner-solo",
        carWashId,
        vehicleId,
        plate: "TESTSETTLE1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "OWNER_CUT",
        status: "DONE",
        paymentStatus: "CASH",
        startedAt: new Date(`${targetDate}T08:00:00+02:00`),
      },
      {
        id: "settle-job-owner-shared",
        carWashId,
        vehicleId,
        plate: "TESTSETTLE1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 4000,
        ownerExpectedCut: 2000,
        settlementMode: "OWNER_CUT",
        status: "DONE",
        paymentStatus: "MOMO",
        startedAt: new Date(`${targetDate}T09:00:00+02:00`),
      },
      {
        id: "settle-job-owner-credit",
        carWashId,
        vehicleId,
        plate: "TESTSETTLE1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 4500,
        ownerExpectedCut: 2250,
        settlementMode: "OWNER_CUT",
        status: "DONE",
        paymentStatus: "CREDIT",
        startedAt: new Date(`${targetDate}T09:30:00+02:00`),
      },
      {
        id: "settle-job-counter",
        carWashId,
        vehicleId,
        plate: "TESTSETTLE1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "PAY_AT_COUNTER",
        status: "DONE",
        paymentStatus: "CASH",
        startedAt: new Date(`${targetDate}T10:00:00+02:00`),
      },
      {
        id: "settle-job-voided",
        carWashId,
        vehicleId,
        plate: "TESTSETTLE1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "OWNER_CUT",
        status: "VOIDED",
        paymentStatus: "UNPAID",
        startedAt: new Date(`${targetDate}T11:00:00+02:00`),
      },
      {
        id: "settle-job-other-day",
        carWashId,
        vehicleId,
        plate: "TESTSETTLE1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "OWNER_CUT",
        status: "DONE",
        paymentStatus: "CASH",
        startedAt: new Date(`${otherDate}T08:00:00+02:00`),
      },
    ])

    await db.insert(washWorkers).values([
      {
        id: "settle-ww-solo-a",
        carWashId,
        washJobId: "settle-job-owner-solo",
        workerId: workerAId,
        shareAmount: 1500,
      },
      {
        id: "settle-ww-shared-a",
        carWashId,
        washJobId: "settle-job-owner-shared",
        workerId: workerAId,
        shareAmount: 1000,
      },
      {
        id: "settle-ww-shared-b",
        carWashId,
        washJobId: "settle-job-owner-shared",
        workerId: workerBId,
        shareAmount: 1000,
      },
      {
        id: "settle-ww-credit-a",
        carWashId,
        washJobId: "settle-job-owner-credit",
        workerId: workerAId,
        shareAmount: 2250,
      },
      {
        id: "settle-ww-counter-a",
        carWashId,
        washJobId: "settle-job-counter",
        workerId: workerAId,
        shareAmount: 1500,
      },
      {
        id: "settle-ww-voided-a",
        carWashId,
        washJobId: "settle-job-voided",
        workerId: workerAId,
        shareAmount: 1500,
      },
      {
        id: "settle-ww-other-day-a",
        carWashId,
        washJobId: "settle-job-other-day",
        workerId: workerAId,
        shareAmount: 1500,
      },
    ])

    await db.insert(expenses).values([
      {
        id: "settle-adv-today",
        carWashId,
        type: "ADVANCE",
        amount: 500,
        workerId: workerAId,
        occurredOn: targetDate,
      },
      {
        id: "settle-adv-other-day",
        carWashId,
        type: "ADVANCE",
        amount: 700,
        workerId: workerAId,
        occurredOn: otherDate,
      },
      {
        id: "settle-exp-soap",
        carWashId,
        type: "SOAP",
        amount: 1000,
        workerId: workerAId,
        occurredOn: targetDate,
      },
    ])
  })

  afterAll(async () => {
    await cleanup()
  })

  it("batches assignment, advance, and remittance updates without touching credit, voided, or other-day rows", async () => {
    const result = await settleWorker({ workerId: workerAId, date: targetDate })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.from).toBe(targetDate)
      expect(result.data.to).toBe(targetDate)
      expect(result.data.deferredCreditCut).toBe(2250)
    }

    const wwRows = await db
      .select({
        id: washWorkers.id,
        settlementStatus: washWorkers.settlementStatus,
      })
      .from(washWorkers)
      .where(eq(washWorkers.carWashId, carWashId))
    const wwById = new Map(wwRows.map((row) => [row.id, row.settlementStatus]))

    expect(wwById.get("settle-ww-solo-a")).toBe("DEDUCTED")
    expect(wwById.get("settle-ww-shared-a")).toBe("DEDUCTED")
    expect(wwById.get("settle-ww-shared-b")).toBe("PENDING")
    expect(wwById.get("settle-ww-credit-a")).toBe("PENDING")
    expect(wwById.get("settle-ww-counter-a")).toBe("PAID")
    expect(wwById.get("settle-ww-voided-a")).toBe("PENDING")
    expect(wwById.get("settle-ww-other-day-a")).toBe("PENDING")

    const jobRows = await db
      .select({ id: washJobs.id, remittedAt: washJobs.remittedAt })
      .from(washJobs)
      .where(eq(washJobs.carWashId, carWashId))
    const jobById = new Map(jobRows.map((row) => [row.id, row.remittedAt]))

    expect(jobById.get("settle-job-owner-solo")).not.toBeNull()
    expect(jobById.get("settle-job-owner-shared")).toBeNull()
    expect(jobById.get("settle-job-owner-credit")).toBeNull()
    expect(jobById.get("settle-job-counter")).toBeNull()
    expect(jobById.get("settle-job-voided")).toBeNull()
    expect(jobById.get("settle-job-other-day")).toBeNull()

    const expRows = await db
      .select({ id: expenses.id, settledAt: expenses.settledAt })
      .from(expenses)
      .where(eq(expenses.carWashId, carWashId))
    const expById = new Map(expRows.map((row) => [row.id, row.settledAt]))

    expect(expById.get("settle-adv-today")).not.toBeNull()
    expect(expById.get("settle-adv-other-day")).toBeNull()
    expect(expById.get("settle-exp-soap")).toBeNull()

    // Settling worker B completes the shared OWNER_CUT job remittance.
    const second = await settleWorker({ workerId: workerBId, date: targetDate })
    expect(second.ok).toBe(true)

    const [sharedJob] = await db
      .select({ remittedAt: washJobs.remittedAt })
      .from(washJobs)
      .where(eq(washJobs.id, "settle-job-owner-shared"))
    expect(sharedJob?.remittedAt).not.toBeNull()
  })
})
