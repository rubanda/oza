import { describe, expect, it } from "vitest"

import {
  CATEGORY_AMOUNT_MESSAGE,
  CATEGORY_SPLIT_MESSAGE,
  CLEANING_SPLIT_MESSAGE,
  SIMONIZE_SPLIT_MESSAGE,
  categoryPricingError,
  computeWashServicePricing,
  parseCategoryPricing,
  parseFullCategoryPricing,
  parseRwfInteger,
  parseSimonizePricing,
} from "./category-pricing"

describe("category pricing", () => {
  it("accepts whole non-negative RWF amounts", () => {
    expect(parseRwfInteger(0)).toBe(0)
    expect(parseRwfInteger(3000)).toBe(3000)
    expect(parseRwfInteger("1500")).toBe(1500)
  })

  it("rejects negative, fractional, and empty amounts", () => {
    expect(parseRwfInteger(-1)).toBeNull()
    expect(parseRwfInteger(1500.5)).toBeNull()
    expect(parseRwfInteger("")).toBeNull()
    expect(parseRwfInteger("12.5")).toBeNull()
    expect(parseRwfInteger("abc")).toBeNull()
  })

  it("requires owner cut plus worker share to equal the base price", () => {
    expect(
      categoryPricingError({
        basePrice: 3000,
        ownerCutAmount: 1500,
        workerDefaultShare: 1500,
      })
    ).toBeNull()

    expect(
      categoryPricingError({
        basePrice: 3000,
        ownerCutAmount: 1000,
        workerDefaultShare: 1500,
      })
    ).toBe(CATEGORY_SPLIT_MESSAGE)
  })

  it("rejects invalid amounts before checking the split", () => {
    expect(
      categoryPricingError({
        basePrice: 3000.25,
        ownerCutAmount: 1500,
        workerDefaultShare: 1500,
      })
    ).toBe(CATEGORY_AMOUNT_MESSAGE)
  })

  it("returns parsed integers when the split is valid", () => {
    expect(
      parseCategoryPricing({
        basePrice: "5000",
        ownerCutAmount: "2500",
        workerDefaultShare: "2500",
      })
    ).toEqual({
      ok: true,
      data: {
        basePrice: 5000,
        ownerCutAmount: 2500,
        workerDefaultShare: 2500,
      },
    })
  })

  it("validates full category pricing including cleaning split", () => {
    expect(
      parseFullCategoryPricing({
        basePrice: 4000,
        ownerCutAmount: 2000,
        workerDefaultShare: 2000,
        cleaningPrice: 3000,
        cleaningOwnerCut: 1000,
        cleaningWorkerShare: 1500,
      })
    ).toEqual({ ok: false, error: CLEANING_SPLIT_MESSAGE })

    expect(
      parseFullCategoryPricing({
        basePrice: 4000,
        ownerCutAmount: 2000,
        workerDefaultShare: 2000,
        cleaningPrice: 3000,
        cleaningOwnerCut: 1500,
        cleaningWorkerShare: 1500,
      })
    ).toEqual({
      ok: true,
      data: {
        basePrice: 4000,
        ownerCutAmount: 2000,
        workerDefaultShare: 2000,
        cleaningPrice: 3000,
        cleaningOwnerCut: 1500,
        cleaningWorkerShare: 1500,
      },
    })
  })

  it("validates simonize pricing split", () => {
    expect(
      parseSimonizePricing({
        simonizePrice: 1000,
        simonizeOwnerCut: 600,
        simonizeWorkerShare: 500,
      })
    ).toEqual({ ok: false, error: SIMONIZE_SPLIT_MESSAGE })

    expect(
      parseSimonizePricing({
        simonizePrice: "1000",
        simonizeOwnerCut: "500",
        simonizeWorkerShare: "500",
      })
    ).toEqual({
      ok: true,
      data: {
        simonizePrice: 1000,
        simonizeOwnerCut: 500,
        simonizeWorkerShare: 500,
      },
    })
  })

  it("computes wash, cleaning, and simonize pricing and blocks simonize on trucks", () => {
    const simonizePricing = {
      simonizePrice: 1000,
      simonizeOwnerCut: 500,
      simonizeWorkerShare: 500,
    }
    const prius = {
      basePrice: 4000,
      ownerCutAmount: 2000,
      workerDefaultShare: 2000,
      cleaningPrice: 3000,
      cleaningOwnerCut: 1500,
      cleaningWorkerShare: 1500,
      allowsSimonize: true,
    }
    const truck = {
      basePrice: 8000,
      ownerCutAmount: 4000,
      workerDefaultShare: 4000,
      cleaningPrice: 6000,
      cleaningOwnerCut: 3000,
      cleaningWorkerShare: 3000,
      allowsSimonize: false,
    }

    expect(
      computeWashServicePricing({
        category: prius,
        serviceType: "CLEANING",
        simonize: false,
        simonizePricing,
      })
    ).toEqual({
      chargedAmount: 3000,
      ownerExpectedCut: 1500,
      workerDefaultShare: 1500,
      appliedSimonize: false,
      appliedSimonizePrice: 0,
    })

    expect(
      computeWashServicePricing({
        category: prius,
        serviceType: "WASH",
        simonize: true,
        simonizePricing,
      })
    ).toEqual({
      chargedAmount: 5000,
      ownerExpectedCut: 2500,
      workerDefaultShare: 2500,
      appliedSimonize: true,
      appliedSimonizePrice: 1000,
    })

    expect(
      computeWashServicePricing({
        category: truck,
        serviceType: "WASH",
        simonize: true,
        simonizePricing,
      })
    ).toEqual({
      chargedAmount: 8000,
      ownerExpectedCut: 4000,
      workerDefaultShare: 4000,
      appliedSimonize: false,
      appliedSimonizePrice: 0,
    })
  })
})
