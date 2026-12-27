import type { WashServiceType } from "@/lib/constants"

export const CATEGORY_AMOUNT_MESSAGE = "Enter whole RWF amounts of 0 or more."
export const CATEGORY_SPLIT_MESSAGE =
  "Owner cut plus worker share must equal the base price."
export const CLEANING_SPLIT_MESSAGE =
  "Cleaning owner cut plus worker share must equal the cleaning price."
export const SIMONIZE_SPLIT_MESSAGE =
  "Simonize owner cut plus worker share must equal the Simonize price."

export type CategoryPricingInput = {
  basePrice: unknown
  ownerCutAmount: unknown
  workerDefaultShare: unknown
}

export type FullCategoryPricingInput = CategoryPricingInput & {
  cleaningPrice: unknown
  cleaningOwnerCut: unknown
  cleaningWorkerShare: unknown
}

export type SimonizePricingInput = {
  simonizePrice: unknown
  simonizeOwnerCut: unknown
  simonizeWorkerShare: unknown
}

export type SimonizePricing = {
  simonizePrice: number
  simonizeOwnerCut: number
  simonizeWorkerShare: number
}

export type WashServicePricingCategory = {
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
  cleaningPrice: number
  cleaningOwnerCut: number
  cleaningWorkerShare: number
  allowsSimonize: boolean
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

export function cleaningPricingError(input: {
  cleaningPrice: unknown
  cleaningOwnerCut: unknown
  cleaningWorkerShare: unknown
}) {
  const cleaningPrice = parseRwfInteger(input.cleaningPrice)
  const cleaningOwnerCut = parseRwfInteger(input.cleaningOwnerCut)
  const cleaningWorkerShare = parseRwfInteger(input.cleaningWorkerShare)

  if (
    cleaningPrice === null ||
    cleaningOwnerCut === null ||
    cleaningWorkerShare === null
  ) {
    return CATEGORY_AMOUNT_MESSAGE
  }

  if (cleaningOwnerCut + cleaningWorkerShare !== cleaningPrice) {
    return CLEANING_SPLIT_MESSAGE
  }

  return null
}

export function parseFullCategoryPricing(input: FullCategoryPricingInput) {
  const wash = parseCategoryPricing(input)
  if (!wash.ok) return wash

  const cleaningError = cleaningPricingError(input)
  if (cleaningError) return { ok: false as const, error: cleaningError }

  return {
    ok: true as const,
    data: {
      ...wash.data,
      cleaningPrice: parseRwfInteger(input.cleaningPrice)!,
      cleaningOwnerCut: parseRwfInteger(input.cleaningOwnerCut)!,
      cleaningWorkerShare: parseRwfInteger(input.cleaningWorkerShare)!,
    },
  }
}

export function simonizePricingError(input: SimonizePricingInput) {
  const simonizePrice = parseRwfInteger(input.simonizePrice)
  const simonizeOwnerCut = parseRwfInteger(input.simonizeOwnerCut)
  const simonizeWorkerShare = parseRwfInteger(input.simonizeWorkerShare)

  if (
    simonizePrice === null ||
    simonizeOwnerCut === null ||
    simonizeWorkerShare === null
  ) {
    return CATEGORY_AMOUNT_MESSAGE
  }

  if (simonizeOwnerCut + simonizeWorkerShare !== simonizePrice) {
    return SIMONIZE_SPLIT_MESSAGE
  }

  return null
}

export function parseSimonizePricing(input: SimonizePricingInput) {
  const error = simonizePricingError(input)
  if (error) return { ok: false as const, error }

  return {
    ok: true as const,
    data: {
      simonizePrice: parseRwfInteger(input.simonizePrice)!,
      simonizeOwnerCut: parseRwfInteger(input.simonizeOwnerCut)!,
      simonizeWorkerShare: parseRwfInteger(input.simonizeWorkerShare)!,
    },
  }
}

export function computeWashServicePricing(options: {
  category: WashServicePricingCategory
  serviceType: WashServiceType
  simonize: boolean
  simonizePricing: SimonizePricing
}) {
  const { category, serviceType, simonize, simonizePricing } = options
  const isCleaning = serviceType === "CLEANING"
  const basePrice = isCleaning ? category.cleaningPrice : category.basePrice
  const baseOwnerCut = isCleaning
    ? category.cleaningOwnerCut
    : category.ownerCutAmount
  const baseWorkerShare = isCleaning
    ? category.cleaningWorkerShare
    : category.workerDefaultShare

  const appliedSimonize = Boolean(simonize && category.allowsSimonize)
  const appliedSimonizePrice = appliedSimonize
    ? simonizePricing.simonizePrice
    : 0
  const extraOwnerCut = appliedSimonize ? simonizePricing.simonizeOwnerCut : 0
  const extraWorkerShare = appliedSimonize
    ? simonizePricing.simonizeWorkerShare
    : 0

  return {
    chargedAmount: basePrice + appliedSimonizePrice,
    ownerExpectedCut: baseOwnerCut + extraOwnerCut,
    workerDefaultShare: baseWorkerShare + extraWorkerShare,
    appliedSimonize,
    appliedSimonizePrice,
  }
}
