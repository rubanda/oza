import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const carWashId = "test-category-pricing-wash"
let mockIsOwner = true

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  refresh: vi.fn(),
  updateTag: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: () => unknown) => fn,
}))

vi.mock("@/lib/session", () => ({
  requireOwnerSession: async () => ({
    carWashId,
    isOwner: true,
    user: { id: "owner-test" },
  }),
  requireCarWashSession: async () => ({
    carWashId,
    isOwner: mockIsOwner,
    user: { id: mockIsOwner ? "owner-test" : "manager-test" },
  }),
}))

import {
  bulkUpdateCategoryPricingBySize,
  deleteCategory,
  quickCreateVehicleCategory,
  saveCategory,
} from "@/actions/settings"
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

  it("saves a category with clarification columns, handles duplicates, reactivates removed rows, and bulk updates by size", async () => {
    const result = await saveCategory({
      name: "Good Split",
      make: "Toyota",
      model: "RAV4",
      sizeCategory: "MIDDLE",
      typicalCapacityOrBody: "SUV / Crossover",
      vehicleType: "SUV",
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
    expect(saved?.make).toBe("Toyota")
    expect(saved?.model).toBe("RAV4")
    expect(saved?.sizeCategory).toBe("MIDDLE")
    expect(saved?.typicalCapacityOrBody).toBe("SUV / Crossover")
    expect(saved?.vehicleType).toBe("SUV")
    expect(saved?.basePrice).toBe(4000)
    expect(saved?.cleaningPrice).toBe(3000)
    expect(saved?.allowsSimonize).toBe(false)

    // Duplicate active name is rejected cleanly
    const duplicate = await saveCategory({
      name: "Good Split",
      basePrice: 4000,
      ownerCutAmount: 2000,
      workerDefaultShare: 2000,
      cleaningPrice: 3000,
      cleaningOwnerCut: 1500,
      cleaningWorkerShare: 1500,
      allowsSimonize: true,
    })
    expect(duplicate).toEqual({
      ok: false,
      error: "A vehicle with that name already exists.",
    })

    // Soft-deleted row is reactivated on recreate
    await deleteCategory(saved!.id)
    const recreated = await saveCategory({
      name: "Good Split",
      make: "Toyota",
      model: "RAV4",
      sizeCategory: "MIDDLE",
      typicalCapacityOrBody: "SUV / Crossover",
      vehicleType: "SUV",
      basePrice: 5000,
      ownerCutAmount: 2500,
      workerDefaultShare: 2500,
      cleaningPrice: 4000,
      cleaningOwnerCut: 2000,
      cleaningWorkerShare: 2000,
      allowsSimonize: true,
    })
    expect(recreated.ok).toBe(true)

    // Bulk update by size updates matching active rows
    const bulk = await bulkUpdateCategoryPricingBySize({
      sizeCategory: "MIDDLE",
      basePrice: 6000,
      ownerCutAmount: 3000,
      workerDefaultShare: 3000,
      cleaningPrice: 4500,
      cleaningOwnerCut: 2250,
      cleaningWorkerShare: 2250,
    })
    expect(bulk).toEqual({ ok: true, data: { updatedCount: 1 } })

    // Updating prices without passing metadata preserves stored clarification columns
    const priceOnlyEdit = await saveCategory({
      id: saved!.id,
      name: "Good Split",
      basePrice: 6500,
      ownerCutAmount: 3250,
      workerDefaultShare: 3250,
      cleaningPrice: 4500,
      cleaningOwnerCut: 2250,
      cleaningWorkerShare: 2250,
      allowsSimonize: true,
    })
    expect(priceOnlyEdit.ok).toBe(true)

    const [updated] = await db
      .select()
      .from(vehicleCategories)
      .where(eq(vehicleCategories.id, saved!.id))
    expect(updated?.isActive).toBe(true)
    expect(updated?.basePrice).toBe(6500)
    expect(updated?.cleaningPrice).toBe(4500)
    expect(updated?.allowsSimonize).toBe(true)
    expect(updated?.make).toBe("Toyota")
    expect(updated?.model).toBe("RAV4")
    expect(updated?.sizeCategory).toBe("MIDDLE")
    expect(updated?.typicalCapacityOrBody).toBe("SUV / Crossover")
    expect(updated?.vehicleType).toBe("SUV")
  })

  it("quick-creates vehicles for managers and owners using current tier pricing, enforces case-insensitive uniqueness, and reactivates deleted rows", async () => {
    mockIsOwner = false

    const shortName = await quickCreateVehicleCategory({
      name: " A ",
      sizeCategory: "SMALL",
    })
    expect(shortName).toEqual({
      ok: false,
      error: "Enter a vehicle name of at least 2 characters.",
    })

    // Inherits current active MIDDLE pricing (6500 / 4500) set by the previous test
    const managerCreated = await quickCreateVehicleCategory({
      name: "  Toyota   Belta  ",
      sizeCategory: "MIDDLE",
    })
    expect(managerCreated.ok).toBe(true)
    if (!managerCreated.ok) return
    expect(managerCreated.data.name).toBe("Toyota Belta")
    expect(managerCreated.data.sizeCategory).toBe("MIDDLE")
    expect(managerCreated.data.basePrice).toBe(6500)
    expect(managerCreated.data.cleaningPrice).toBe(4500)
    expect(managerCreated.data.allowsSimonize).toBe(true)

    // Case-insensitive duplicate rejected
    const duplicate = await quickCreateVehicleCategory({
      name: "toyota belta",
      sizeCategory: "SMALL",
    })
    expect(duplicate).toEqual({
      ok: false,
      error: "A vehicle with that name already exists.",
    })

    // BIG vehicles and Coasters disable Simonize
    mockIsOwner = true
    const bigCreated = await quickCreateVehicleCategory({
      name: "Dongfeng Tipper",
      sizeCategory: "BIG",
    })
    expect(bigCreated.ok).toBe(true)
    if (!bigCreated.ok) return
    expect(bigCreated.data.allowsSimonize).toBe(false)

    const coasterCreated = await quickCreateVehicleCategory({
      name: "Toyota Coaster Mini",
      sizeCategory: "MIDDLE",
    })
    expect(coasterCreated.ok).toBe(true)
    if (!coasterCreated.ok) return
    expect(coasterCreated.data.allowsSimonize).toBe(false)

    // Soft-deleted row is reactivated with the newly chosen tier's pricing
    await deleteCategory(managerCreated.data.id)
    const reactivated = await quickCreateVehicleCategory({
      name: "Toyota Belta",
      sizeCategory: "SMALL",
    })
    expect(reactivated.ok).toBe(true)
    if (!reactivated.ok) return
    expect(reactivated.data.id).toBe(managerCreated.data.id)
    expect(reactivated.data.sizeCategory).toBe("SMALL")
    expect(reactivated.data.basePrice).toBe(4000)
    expect(reactivated.data.cleaningPrice).toBe(3000)
  })
})
