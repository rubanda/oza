export const CATEGORY_AMOUNT_MESSAGE = "Enter whole RWF amounts of 0 or more."
export const CATEGORY_SPLIT_MESSAGE =
  "Owner cut plus worker share must equal the base price."

export type CategoryPricingInput = {
  basePrice: unknown
  ownerCutAmount: unknown
  workerDefaultShare: unknown
}

export function parseRwfInteger(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0) return null
    return value
  }

  if (typeof value !== "string") return null
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  return Number.parseInt(trimmed, 10)
}

export function categoryPricingError(input: CategoryPricingInput) {
  const basePrice = parseRwfInteger(input.basePrice)
  const ownerCutAmount = parseRwfInteger(input.ownerCutAmount)
  const workerDefaultShare = parseRwfInteger(input.workerDefaultShare)

  if (
    basePrice === null ||
    ownerCutAmount === null ||
    workerDefaultShare === null
  ) {
    return CATEGORY_AMOUNT_MESSAGE
  }

  if (ownerCutAmount + workerDefaultShare !== basePrice) {
    return CATEGORY_SPLIT_MESSAGE
  }

  return null
}

export function parseCategoryPricing(input: CategoryPricingInput) {
  const error = categoryPricingError(input)
  if (error) return { ok: false as const, error }

  return {
    ok: true as const,
    data: {
      basePrice: parseRwfInteger(input.basePrice)!,
      ownerCutAmount: parseRwfInteger(input.ownerCutAmount)!,
      workerDefaultShare: parseRwfInteger(input.workerDefaultShare)!,
    },
  }
}
