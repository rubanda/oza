import { describe, expect, it } from "vitest"

import {
  CATEGORY_AMOUNT_MESSAGE,
  CATEGORY_SPLIT_MESSAGE,
  categoryPricingError,
  parseCategoryPricing,
  parseRwfInteger,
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
})
