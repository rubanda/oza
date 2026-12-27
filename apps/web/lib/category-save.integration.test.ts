import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const carWashId = "test-category-pricing-wash"

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock("@/lib/session", () => ({
  requireOwnerSession: async () => ({
    carWashId,
    isOwner: true,
    user: { id: "owner-test" },
  }),
  requireCarWashSession: async () => ({
    carWashId,
    isOwner: true,
    user: { id: "owner-test" },
  }),
}))

import { saveCategory } from "@/actions/settings"
import { db } from "@/db"
import { carWashes, vehicleCategories } from "@/db/schema"
import {
  CATEGORY_SPLIT_MESSAGE,
  CLEANING_SPLIT_MESSAGE,
} from "@/lib/category-pricing"

async function cleanup() {
  await db
    .delete(vehicleCategories)
    .where(eq(vehicleCategories.carWashId, carWashId))
  await db.delete(carWashes).where(eq(carWashes.id, carWashId))
}

describe("saveCategory split validation", () => {
  beforeAll(async () => {
    await cleanup()
    await db.insert(carWashes).values({
      id: carWashId,
      name: "Category Pricing Test",
      location: "Kigali",
    })
  })

  afterAll(async () => {
    await cleanup()
  })

  it("rejects a split that does not add up to the base price", async () => {
    const result = await saveCategory({
      name: "Bad Split",
      basePrice: 3000,
      ownerCutAmount: 1000,
      workerDefaultShare: 1500,
      cleaningPrice: 2000,
      cleaningOwnerCut: 1000,
      cleaningWorkerShare: 1000,
      allowsSimonize: true,
    })

    expect(result).toEqual({ ok: false, error: CATEGORY_SPLIT_MESSAGE })
  })

  it("rejects a cleaning split that does not add up to the cleaning price", async () => {
    const result = await saveCategory({
      name: "Bad Cleaning Split",
      basePrice: 4000,
      ownerCutAmount: 2000,
      workerDefaultShare: 2000,
      cleaningPrice: 3000,
      cleaningOwnerCut: 1000,
      cleaningWorkerShare: 1500,
      allowsSimonize: true,
    })

    expect(result).toEqual({ ok: false, error: CLEANING_SPLIT_MESSAGE })
  })

  it("saves a category when wash and cleaning splits are valid", async () => {
    const result = await saveCategory({
      name: "Good Split",
      basePrice: 4000,
      ownerCutAmount: 2000,
      workerDefaultShare: 2000,
      cleaningPrice: 3000,
      cleaningOwnerCut: 1500,
      cleaningWorkerShare: 1500,
      allowsSimonize: false,
    })

    expect(result.ok).toBe(true)

    const [saved] = await db
      .select()
      .from(vehicleCategories)
      .where(eq(vehicleCategories.carWashId, carWashId))

    expect(saved?.name).toBe("Good Split")
    expect(saved?.basePrice).toBe(4000)
    expect(saved?.cleaningPrice).toBe(3000)
    expect(saved?.allowsSimonize).toBe(false)
  })
})
