import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const carWashId = "test-wash-settlement-car-wash"
const ownerUserId = "test-wash-settlement-owner"
const categoryId = "test-wash-settlement-category"
const workerId = "test-wash-settlement-worker"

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
    user: { id: ownerUserId },
  }),
}))

import { createWashJob } from "@/actions/wash-jobs"
import { db } from "@/db"
import {
  carWashes,
  user,
  vehicleCategories,
  vehicles,
  washJobs,
  washWorkers,
  workers,
} from "@/db/schema"

async function cleanup() {
  await db.delete(washWorkers).where(eq(washWorkers.carWashId, carWashId))
  await db.delete(washJobs).where(eq(washJobs.carWashId, carWashId))
  await db.delete(vehicles).where(eq(vehicles.carWashId, carWashId))
  await db
    .delete(vehicleCategories)
    .where(eq(vehicleCategories.carWashId, carWashId))
  await db.delete(workers).where(eq(workers.carWashId, carWashId))
  await db.delete(user).where(eq(user.id, ownerUserId))
  await db.delete(carWashes).where(eq(carWashes.id, carWashId))
}

describe("createWashJob tenant settlement mode", () => {
  beforeAll(async () => {
    await cleanup()
    await db.insert(carWashes).values({
      id: carWashId,
      name: "Settlement Tenant Wash",
      location: "Kigali",
      defaultSettlementMode: "OWNER_CUT",
    })
    await db.insert(user).values({
      id: ownerUserId,
      name: "Settlement Test Owner",
      email: "wash-settlement-test@oza.rw",
      role: "OWNER",
      carWashId,
    })
    await db.insert(vehicleCategories).values({
      id: categoryId,
      carWashId,
      name: "Small Car",
      basePrice: 4000,
      ownerCutAmount: 2000,
      workerDefaultShare: 2000,
      cleaningPrice: 3000,
      cleaningOwnerCut: 1500,
      cleaningWorkerShare: 1500,
      allowsSimonize: true,
    })
    await db.insert(workers).values({
      id: workerId,
      carWashId,
      name: "Test Worker",
      isActive: true,
    })
  })

  afterAll(async () => {
    await cleanup()
  })

  it("ignores stale PAY_AT_COUNTER from client when company is set to OWNER_CUT", async () => {
    const result = await createWashJob({
      plate: "RAS100A",
      categoryId,
      serviceType: "WASH",
      simonize: false,
      chargedAmount: 4000,
      ownerExpectedCut: 2000,
      settlementMode: "PAY_AT_COUNTER",
      paymentStatus: "UNPAID",
      workerShares: [{ workerId, shareAmount: 2000 }],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const [job] = await db
      .select({ settlementMode: washJobs.settlementMode })
      .from(washJobs)
      .where(eq(washJobs.id, result.data.washJobId))
    expect(job?.settlementMode).toBe("OWNER_CUT")
  })

  it("uses company OWNER_CUT when settlementMode is omitted", async () => {
    const result = await createWashJob({
      plate: "RAS101A",
      categoryId,
      serviceType: "WASH",
      simonize: false,
      chargedAmount: 4000,
      ownerExpectedCut: 2000,
      paymentStatus: "UNPAID",
      workerShares: [{ workerId, shareAmount: 2000 }],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const [job] = await db
      .select({ settlementMode: washJobs.settlementMode })
      .from(washJobs)
      .where(eq(washJobs.id, result.data.washJobId))
    expect(job?.settlementMode).toBe("OWNER_CUT")
  })

  it("uses company PAY_AT_COUNTER when client sends stale OWNER_CUT", async () => {
    await db
      .update(carWashes)
      .set({ defaultSettlementMode: "PAY_AT_COUNTER" })
      .where(eq(carWashes.id, carWashId))

    const result = await createWashJob({
      plate: "RAS102A",
      categoryId,
      serviceType: "WASH",
      simonize: false,
      chargedAmount: 4000,
      ownerExpectedCut: 2000,
      settlementMode: "OWNER_CUT",
      paymentStatus: "UNPAID",
      workerShares: [{ workerId, shareAmount: 2000 }],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const [job] = await db
      .select({ settlementMode: washJobs.settlementMode })
      .from(washJobs)
      .where(eq(washJobs.id, result.data.washJobId))
    expect(job?.settlementMode).toBe("PAY_AT_COUNTER")
  })
})
