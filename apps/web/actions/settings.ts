"use server"

import { and, eq } from "drizzle-orm"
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
  SETTLEMENT_MODES,
} from "@/lib/constants"
import { serializeEnabledPaymentMethods } from "@/lib/payment-methods"
import { createId } from "@/lib/ids"
import { getCarWash } from "@/lib/queries"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireCarWashSession, requireOwnerSession } from "@/lib/session"

const carWashSchema = z.object({
  name: z.string().trim().min(2).max(80),
  location: z.string().trim().max(120),
  defaultSettlementMode: z.enum(SETTLEMENT_MODES),
})

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(60),
  basePrice: z.number().int().min(0),
  ownerCutAmount: z.number().int().min(0),
  workerDefaultShare: z.number().int().min(0),
  cleaningPrice: z.number().int().min(0),
  cleaningOwnerCut: z.number().int().min(0),
  cleaningWorkerShare: z.number().int().min(0),
  allowsSimonize: z.boolean().default(true),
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
      ...parsed.data,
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

  if (parsed.data.id) {
    const updated = await db
      .update(vehicleCategories)
      .set({
        name: parsed.data.name,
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
    await db.insert(vehicleCategories).values({
      id: createId(),
      carWashId,
      name: parsed.data.name,
      ...pricing.data,
      allowsSimonize: parsed.data.allowsSimonize,
    })
  }

  refreshSettings()
  return ok(undefined)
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

  if (parsed.data.id) {
    const updated = await db
      .update(workers)
      .set({
        name: parsed.data.name,
        phone: parsed.data.phone,
        commissionType: parsed.data.commissionType,
        commissionValue,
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

  return { carWash, categories, workers: staff }
}
