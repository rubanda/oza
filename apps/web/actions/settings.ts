"use server"

import { and, eq, ne, sql } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { carWashes, vehicleCategories, workers } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import {
  parseFullCategoryPricing,
  parseSimonizePricing,
} from "@/lib/category-pricing"
import {
  COMMISSION_TYPES,
  CONFIGURABLE_PAYMENT_METHODS,
  CREDIT_WASH_POLICIES,
  SETTLEMENT_MODES,
  SETTLEMENT_PERIODS,
} from "@/lib/constants"
import { serializeEnabledPaymentMethods } from "@/lib/payment-methods"
import { createId } from "@/lib/ids"
import { getCarWash } from "@/lib/queries"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireCarWashSession, requireOwnerSession } from "@/lib/session"
import {
  VEHICLE_SIZE_CATEGORIES,
  defaultAllowsSimonize,
  normalizeVehicleName,
  resolveSizeTierPricing,
} from "@/lib/vehicle-catalog"

const carWashSchema = z.object({
  name: z.string().trim().min(2).max(80),
  location: z.string().trim().max(120),
  defaultSettlementMode: z.enum(SETTLEMENT_MODES),
  settlementPeriod: z.enum(SETTLEMENT_PERIODS),
  creditWashPolicy: z.enum(CREDIT_WASH_POLICIES),
  showReceiptGrossAndPayouts: z.boolean().optional(),
})

const receiptPreferencesSchema = z.object({
  showReceiptGrossAndPayouts: z.boolean(),
})

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(80),
  make: z.string().trim().max(60).optional(),
  model: z.string().trim().max(80).optional(),
  sizeCategory: z.enum(VEHICLE_SIZE_CATEGORIES).nullable().optional(),
  typicalCapacityOrBody: z.string().trim().max(80).optional(),
  vehicleType: z.string().trim().max(80).optional(),
  basePrice: z.number().int().min(0),
  ownerCutAmount: z.number().int().min(0),
  workerDefaultShare: z.number().int().min(0),
  cleaningPrice: z.number().int().min(0),
  cleaningOwnerCut: z.number().int().min(0),
  cleaningWorkerShare: z.number().int().min(0),
  allowsSimonize: z.boolean().default(true),
})

const quickCreateVehicleSchema = z.object({
  name: z
    .string()
    .transform(normalizeVehicleName)
    .pipe(z.string().min(2).max(80)),
  sizeCategory: z.enum(VEHICLE_SIZE_CATEGORIES),
})

const bulkSizePricingSchema = z.object({
  sizeCategory: z.enum(VEHICLE_SIZE_CATEGORIES),
  basePrice: z.number().int().min(0),
  ownerCutAmount: z.number().int().min(0),
  workerDefaultShare: z.number().int().min(0),
  cleaningPrice: z.number().int().min(0),
  cleaningOwnerCut: z.number().int().min(0),
  cleaningWorkerShare: z.number().int().min(0),
  allowsSimonize: z.boolean().optional(),
})

const simonizePricingSchema = z.object({
  simonizePrice: z.number().int().min(0),
  simonizeOwnerCut: z.number().int().min(0),
  simonizeWorkerShare: z.number().int().min(0),
})

const workerSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(30),
  commissionType: z.enum(COMMISSION_TYPES),
  commissionValue: z.number().int().min(0),
  settlementPeriod: z.enum(SETTLEMENT_PERIODS).nullable().optional(),
  isActive: z.boolean(),
})

function refreshSettings() {
  revalidateDashboard()
}

export async function updateCarWash(input: unknown) {
  const { carWashId } = await requireOwnerSession()
  const parsed = carWashSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Check the car wash details and try again.")
  }

  await db
    .update(carWashes)
    .set({
      name: parsed.data.name,
      location: parsed.data.location,
      defaultSettlementMode: parsed.data.defaultSettlementMode,
      settlementPeriod: parsed.data.settlementPeriod,
      creditWashPolicy: parsed.data.creditWashPolicy,
      ...(parsed.data.showReceiptGrossAndPayouts !== undefined
        ? {
          showReceiptGrossAndPayouts:
            parsed.data.showReceiptGrossAndPayouts,
        }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(carWashes.id, carWashId))

  refreshSettings()
  return ok(undefined)
}

export async function updateReceiptPreferences(input: unknown) {
  const { carWashId } = await requireOwnerSession()
  const parsed = receiptPreferencesSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Could not update receipt preferences.")
  }

  await db
    .update(carWashes)
    .set({
      showReceiptGrossAndPayouts: parsed.data.showReceiptGrossAndPayouts,
      updatedAt: new Date(),
    })
    .where(eq(carWashes.id, carWashId))

  refreshSettings()
  return ok(undefined)
}

export async function saveCategory(input: unknown) {
  const { carWashId } = await requireOwnerSession()
  const parsed = categorySchema.safeParse(input)
  if (!parsed.success) {
    return fail("Check the category amounts and try again.")
  }

  const pricing = parseFullCategoryPricing(parsed.data)
  if (!pricing.ok) return fail(pricing.error)

  const partialMetadata = {
    ...(parsed.data.make !== undefined ? { make: parsed.data.make } : {}),
    ...(parsed.data.model !== undefined ? { model: parsed.data.model } : {}),
    ...(parsed.data.sizeCategory !== undefined
      ? { sizeCategory: parsed.data.sizeCategory }
      : {}),
    ...(parsed.data.typicalCapacityOrBody !== undefined
      ? { typicalCapacityOrBody: parsed.data.typicalCapacityOrBody }
      : {}),
    ...(parsed.data.vehicleType !== undefined
      ? { vehicleType: parsed.data.vehicleType }
      : {}),
  }

  if (parsed.data.id) {
    const [collision] = await db
      .select({ id: vehicleCategories.id })
      .from(vehicleCategories)
      .where(
        and(
          eq(vehicleCategories.carWashId, carWashId),
          eq(vehicleCategories.name, parsed.data.name),
          ne(vehicleCategories.id, parsed.data.id)
        )
      )
      .limit(1)

    if (collision) {
      return fail("A vehicle with that name already exists.")
    }

    const updated = await db
      .update(vehicleCategories)
      .set({
        name: parsed.data.name,
        ...partialMetadata,
        ...pricing.data,
        allowsSimonize: parsed.data.allowsSimonize,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(vehicleCategories.id, parsed.data.id),
          eq(vehicleCategories.carWashId, carWashId)
        )
      )
      .returning({ id: vehicleCategories.id })

    if (!updated[0]) return fail("Category not found.")
  } else {
    const [existing] = await db
      .select({
        id: vehicleCategories.id,
        isActive: vehicleCategories.isActive,
      })
      .from(vehicleCategories)
      .where(
        and(
          eq(vehicleCategories.carWashId, carWashId),
          eq(vehicleCategories.name, parsed.data.name)
        )
      )
      .limit(1)

    if (existing) {
      if (existing.isActive) {
        return fail("A vehicle with that name already exists.")
      }

      await db
        .update(vehicleCategories)
        .set({
          ...partialMetadata,
          ...pricing.data,
          allowsSimonize: parsed.data.allowsSimonize,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(vehicleCategories.id, existing.id),
            eq(vehicleCategories.carWashId, carWashId)
          )
        )
    } else {
      await db.insert(vehicleCategories).values({
        id: createId(),
        carWashId,
        name: parsed.data.name,
        make: parsed.data.make ?? "",
        model: parsed.data.model ?? "",
        sizeCategory: parsed.data.sizeCategory ?? null,
        typicalCapacityOrBody: parsed.data.typicalCapacityOrBody ?? "",
        vehicleType: parsed.data.vehicleType ?? "",
        ...pricing.data,
        allowsSimonize: parsed.data.allowsSimonize,
      })
    }
  }

  refreshSettings()
  return ok(undefined)
}

export async function quickCreateVehicleCategory(input: unknown) {
  const { carWashId } = await requireCarWashSession()
  const parsed = quickCreateVehicleSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Enter a vehicle name of at least 2 characters.")
  }

  const [existingRows, activeCategories] = await Promise.all([
    db
      .select()
      .from(vehicleCategories)
      .where(
        and(
          eq(vehicleCategories.carWashId, carWashId),
          sql`lower(${vehicleCategories.name}) = ${parsed.data.name.toLowerCase()}`
        )
      )
      .limit(1),
    db
      .select()
      .from(vehicleCategories)
      .where(
        and(
          eq(vehicleCategories.carWashId, carWashId),
          eq(vehicleCategories.isActive, true)
        )
      ),
  ])

  const existing = existingRows[0]
  if (existing?.isActive) {
    return fail("A vehicle with that name already exists.")
  }

  const tierPricing = resolveSizeTierPricing(
    activeCategories,
    parsed.data.sizeCategory
  )
  const allowsSimonize = defaultAllowsSimonize({
    sizeCategory: parsed.data.sizeCategory,
    model: parsed.data.name,
    vehicleType: "",
  })
    ? tierPricing.allowsSimonize
    : false

  const [saved] = existing
    ? await db
      .update(vehicleCategories)
      .set({
        name: parsed.data.name,
        sizeCategory: parsed.data.sizeCategory,
        basePrice: tierPricing.basePrice,
        ownerCutAmount: tierPricing.ownerCutAmount,
        workerDefaultShare: tierPricing.workerDefaultShare,
        cleaningPrice: tierPricing.cleaningPrice,
        cleaningOwnerCut: tierPricing.cleaningOwnerCut,
        cleaningWorkerShare: tierPricing.cleaningWorkerShare,
        allowsSimonize,
        isActive: true,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(vehicleCategories.id, existing.id),
          eq(vehicleCategories.carWashId, carWashId)
        )
      )
      .returning()
    : await db
      .insert(vehicleCategories)
      .values({
        id: createId(),
        carWashId,
        name: parsed.data.name,
        make: "",
        model: "",
        sizeCategory: parsed.data.sizeCategory,
        typicalCapacityOrBody: "",
        vehicleType: "",
        basePrice: tierPricing.basePrice,
        ownerCutAmount: tierPricing.ownerCutAmount,
        workerDefaultShare: tierPricing.workerDefaultShare,
        cleaningPrice: tierPricing.cleaningPrice,
        cleaningOwnerCut: tierPricing.cleaningOwnerCut,
        cleaningWorkerShare: tierPricing.cleaningWorkerShare,
        allowsSimonize,
      })
      .returning()

  if (!saved) {
    return fail("Could not add vehicle. Try again.")
  }

  refreshSettings()
  return ok({
    id: saved.id,
    name: saved.name,
    make: saved.make,
    model: saved.model,
    sizeCategory: parsed.data.sizeCategory,
    typicalCapacityOrBody: saved.typicalCapacityOrBody,
    vehicleType: saved.vehicleType,
    basePrice: saved.basePrice,
    ownerCutAmount: saved.ownerCutAmount,
    workerDefaultShare: saved.workerDefaultShare,
    cleaningPrice: saved.cleaningPrice,
    cleaningOwnerCut: saved.cleaningOwnerCut,
    cleaningWorkerShare: saved.cleaningWorkerShare,
    allowsSimonize: saved.allowsSimonize,
  })
}

export async function bulkUpdateCategoryPricingBySize(input: unknown) {
  const { carWashId } = await requireOwnerSession()
  const parsed = bulkSizePricingSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Check the category amounts and try again.")
  }

  const pricing = parseFullCategoryPricing(parsed.data)
  if (!pricing.ok) return fail(pricing.error)

  const updated = await db
    .update(vehicleCategories)
    .set({
      ...pricing.data,
      ...(parsed.data.allowsSimonize !== undefined
        ? { allowsSimonize: parsed.data.allowsSimonize }
        : {}),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(vehicleCategories.carWashId, carWashId),
        eq(vehicleCategories.sizeCategory, parsed.data.sizeCategory),
        eq(vehicleCategories.isActive, true)
      )
    )
    .returning({ id: vehicleCategories.id })

  refreshSettings()
  return ok({ updatedCount: updated.length })
}

export async function updateSimonizePricing(input: unknown) {
  const { carWashId } = await requireOwnerSession()
  const parsed = simonizePricingSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Check the Simonize amounts and try again.")
  }

  const pricing = parseSimonizePricing(parsed.data)
  if (!pricing.ok) return fail(pricing.error)

  await db
    .update(carWashes)
    .set({
      ...pricing.data,
      updatedAt: new Date(),
    })
    .where(eq(carWashes.id, carWashId))

  refreshSettings()
  return ok(undefined)
}

export async function deleteCategory(id: string) {
  const { carWashId } = await requireOwnerSession()
  const parsed = z.string().min(1).safeParse(id)
  if (!parsed.success) return fail("Category not found.")

  await db
    .update(vehicleCategories)
    .set({ isActive: false, updatedAt: new Date() })
    .where(
      and(
        eq(vehicleCategories.id, parsed.data),
        eq(vehicleCategories.carWashId, carWashId)
      )
    )

  refreshSettings()
  return ok(undefined)
}

export async function saveWorker(input: unknown) {
  const { carWashId } = await requireOwnerSession()
  const parsed = workerSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Check the worker details and try again.")
  }

  if (
    parsed.data.commissionType === "PERCENT" &&
    parsed.data.commissionValue > 100
  ) {
    return fail("Percent commission cannot be more than 100.")
  }

  const commissionValue =
    parsed.data.commissionType === "DEFAULT" ? 0 : parsed.data.commissionValue

  const settlementPeriod =
    parsed.data.settlementPeriod === undefined
      ? undefined
      : parsed.data.settlementPeriod

  if (parsed.data.id) {
    const updated = await db
      .update(workers)
      .set({
        name: parsed.data.name,
        phone: parsed.data.phone,
        commissionType: parsed.data.commissionType,
        commissionValue,
        ...(settlementPeriod !== undefined ? { settlementPeriod } : {}),
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
      })
      .where(
        and(eq(workers.id, parsed.data.id), eq(workers.carWashId, carWashId))
      )
      .returning({ id: workers.id })

    if (!updated[0]) return fail("Worker not found.")
  } else {
    await db.insert(workers).values({
      id: createId(),
      carWashId,
      name: parsed.data.name,
      phone: parsed.data.phone,
      commissionType: parsed.data.commissionType,
      commissionValue,
      settlementPeriod: settlementPeriod ?? null,
      isActive: parsed.data.isActive,
    })
  }

  refreshSettings()
  return ok(undefined)
}

export async function deleteWorker(id: string) {
  const { carWashId } = await requireOwnerSession()
  const parsed = z.string().min(1).safeParse(id)
  if (!parsed.success) return fail("Worker not found.")

  await db
    .update(workers)
    .set({ isActive: false, updatedAt: new Date() })
    .where(and(eq(workers.id, parsed.data), eq(workers.carWashId, carWashId)))

  refreshSettings()
  return ok(undefined)
}

const paymentMethodsSchema = z.object({
  methods: z.array(z.enum(CONFIGURABLE_PAYMENT_METHODS)).min(1),
})

export async function updatePaymentMethods(input: unknown) {
  const { carWashId } = await requireOwnerSession()
  const parsed = paymentMethodsSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Keep at least one payment method enabled.")
  }

  await db
    .update(carWashes)
    .set({
      enabledPaymentMethods: serializeEnabledPaymentMethods(parsed.data.methods),
      updatedAt: new Date(),
    })
    .where(eq(carWashes.id, carWashId))

  refreshSettings()
  return ok(undefined)
}

export async function getSettingsData() {
  const { carWashId } = await requireCarWashSession()
  const [carWash, categories, staff] = await Promise.all([
    getCarWash(carWashId),
    db
      .select()
      .from(vehicleCategories)
      .where(
        and(
          eq(vehicleCategories.carWashId, carWashId),
          eq(vehicleCategories.isActive, true)
        )
      ),
    db.select().from(workers).where(eq(workers.carWashId, carWashId)),
  ])

  const sortedCategories = [...categories].sort((a, b) => {
    const aGeneric = a.make === "" ? 0 : 1
    const bGeneric = b.make === "" ? 0 : 1
    if (aGeneric !== bGeneric) return aGeneric - bGeneric
    return a.name.localeCompare(b.name)
  })

  return { carWash, categories: sortedCategories, workers: staff }
}
