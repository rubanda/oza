"use server"

import { and, eq, inArray, sql } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import {
  carWashes,
  vehicleCategories,
  vehicles,
  washJobs,
  washWorkers,
  workers,
} from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import {
  DEFAULT_SIMONIZE_PRICING,
  PAYMENT_STATUSES,
  SETTLEMENT_MODES,
  WASH_SERVICE_TYPES,
  WASH_STATUSES,
} from "@/lib/constants"
import { createId } from "@/lib/ids"
import {
  isPaymentMethodAllowed,
  parseEnabledPaymentMethods,
} from "@/lib/payment-methods"
import { normalizePlate } from "@/lib/plate"
import {
  revalidateDashboard,
  revalidateDashboardAfterWash,
} from "@/lib/revalidate-dashboard"
import { requireCarWashSession } from "@/lib/session"

const createWashSchema = z.object({
  plate: z.string().trim().min(3).max(20),
  categoryId: z.string().min(1),
  serviceType: z.enum(WASH_SERVICE_TYPES).default("WASH"),
  simonize: z.boolean().default(false),
  chargedAmount: z.number().int().min(0),
  ownerExpectedCut: z.number().int().min(0),
  settlementMode: z.enum(SETTLEMENT_MODES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).default("UNPAID"),
  customerName: z.string().trim().max(80).default(""),
  customerPhone: z.string().trim().max(30).default(""),
  notes: z.string().trim().max(200).default(""),
  workerShares: z
    .array(
      z.object({
        workerId: z.string().min(1),
        shareAmount: z.number().int().min(0),
      })
    )
    .min(1),
})

function refreshOps() {
  revalidateDashboard()
}

export async function createWashJob(input: unknown) {
  const { carWashId, user } = await requireCarWashSession()
  const parsed = createWashSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Check the wash details and try again.")
  }

  const plate = normalizePlate(parsed.data.plate)
  if (plate.length < 3) {
    return fail("Enter a valid plate number.")
  }

  if (parsed.data.ownerExpectedCut > parsed.data.chargedAmount) {
    return fail("Owner cut cannot be higher than the charged amount.")
  }

  const workerShareTotal = parsed.data.workerShares.reduce(
    (sum, share) => sum + share.shareAmount,
    0
  )
  if (workerShareTotal > parsed.data.chargedAmount) {
    return fail("Worker shares cannot be higher than the charged amount.")
  }
  const ownerExpectedCut = parsed.data.chargedAmount - workerShareTotal

  const workerIds = parsed.data.workerShares.map((share) => share.workerId)
  const uniqueWorkerIds = new Set(workerIds)
  if (uniqueWorkerIds.size !== workerIds.length) {
    return fail("Each worker can only be selected once.")
  }

  const [[category], [carWash], selectedWorkers] = await Promise.all([
    db
      .select()
      .from(vehicleCategories)
      .where(
        and(
          eq(vehicleCategories.id, parsed.data.categoryId),
          eq(vehicleCategories.carWashId, carWashId),
          eq(vehicleCategories.isActive, true)
        )
      )
      .limit(1),
    db
      .select({
        defaultSettlementMode: carWashes.defaultSettlementMode,
        enabledPaymentMethods: carWashes.enabledPaymentMethods,
        simonizePrice: carWashes.simonizePrice,
      })
      .from(carWashes)
      .where(eq(carWashes.id, carWashId))
      .limit(1),
    db
      .select({ id: workers.id })
      .from(workers)
      .where(
        and(
          eq(workers.carWashId, carWashId),
          eq(workers.isActive, true),
          inArray(workers.id, workerIds)
        )
      ),
  ])

  if (!category) return fail("Choose a vehicle category.")
  if (!carWash) return fail("Car wash not found.")

  if (parsed.data.simonize && !category.allowsSimonize) {
    return fail("Simonize is not available for this vehicle.")
  }

  const appliedSimonizePrice = parsed.data.simonize
    ? (carWash?.simonizePrice ?? DEFAULT_SIMONIZE_PRICING.simonizePrice)
    : 0

  if (
    !isPaymentMethodAllowed(
      parsed.data.paymentStatus,
      parseEnabledPaymentMethods(carWash?.enabledPaymentMethods)
    )
  ) {
    return fail("That payment method is turned off in Settings.")
  }

  if (selectedWorkers.length !== workerIds.length) {
    return fail("Select active workers from this car wash.")
  }

  const washJobId = createId()
  const now = new Date()

  await db.transaction(async (tx) => {
    const [vehicle] = await tx
      .insert(vehicles)
      .values({
        id: createId(),
        carWashId,
        plate,
        categoryId: category.id,
        visitCount: 1,
        lastVisitAt: now,
      })
      .onConflictDoUpdate({
        target: [vehicles.carWashId, vehicles.plate],
        set: {
          categoryId: category.id,
          visitCount: sql`${vehicles.visitCount} + 1`,
          lastVisitAt: now,
          updatedAt: now,
        },
      })
      .returning({ id: vehicles.id })

    await tx.insert(washJobs).values({
      id: washJobId,
      carWashId,
      vehicleId: vehicle!.id,
      plate,
      categoryId: category.id,
      categoryName: category.name,
      serviceType: parsed.data.serviceType,
      simonize: parsed.data.simonize,
      simonizePrice: appliedSimonizePrice,
      chargedAmount: parsed.data.chargedAmount,
      ownerExpectedCut,
      settlementMode: carWash.defaultSettlementMode,
      status: "IN_PROGRESS",
      paymentStatus: parsed.data.paymentStatus,
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      notes: parsed.data.notes,
      createdByUserId: user.id,
    })

    await tx.insert(washWorkers).values(
      parsed.data.workerShares.map((share) => ({
        id: createId(),
        carWashId,
        washJobId,
        workerId: share.workerId,
        shareAmount: share.shareAmount,
      }))
    )
  })

  // Returning immediately after the write keeps Start Wash off the
  // refresh/updateTag path, which would re-render /dashboard/new
  // (layout counts + new-wash queries) before the client promise resolves.
  // Path revalidation still drops stale Queue/Report prefetches so the next
  // visit shows the wash that was just created.
  revalidateDashboardAfterWash()
  return ok({ washJobId, plate })
}

export async function updateWashStatus(input: unknown) {
  const { carWashId, isOwner } = await requireCarWashSession()
  const parsed = z
    .object({
      washJobId: z.string().min(1),
      status: z.enum(WASH_STATUSES),
    })
    .safeParse(input)

  if (!parsed.success) return fail("Could not update wash status.")
  if (parsed.data.status === "VOIDED" && !isOwner) {
    return fail("Only the owner can void a wash.")
  }

  const [job] = await db
    .select()
    .from(washJobs)
    .where(
      and(
        eq(washJobs.id, parsed.data.washJobId),
        eq(washJobs.carWashId, carWashId)
      )
    )
    .limit(1)

  if (!job) return fail("Wash not found.")
  if (job.status === "VOIDED") return fail("This wash is already voided.")

  await db
    .update(washJobs)
    .set({
      status: parsed.data.status,
      completedAt:
        parsed.data.status === "DONE" || parsed.data.status === "VOIDED"
          ? new Date()
          : null,
      updatedAt: new Date(),
    })
    .where(and(eq(washJobs.id, job.id), eq(washJobs.carWashId, carWashId)))

  refreshOps()
  return ok(undefined)
}

export async function updatePaymentStatus(input: unknown) {
  const { carWashId } = await requireCarWashSession()
  const parsed = z
    .object({
      washJobId: z.string().min(1),
      paymentStatus: z.enum(PAYMENT_STATUSES),
      customerName: z.string().trim().max(80).optional(),
      customerPhone: z.string().trim().max(30).optional(),
      notes: z.string().trim().max(200).optional(),
    })
    .safeParse(input)

  if (!parsed.success) return fail("Could not update payment status.")

  const [[job], [carWash]] = await Promise.all([
    db
      .select()
      .from(washJobs)
      .where(
        and(
          eq(washJobs.id, parsed.data.washJobId),
          eq(washJobs.carWashId, carWashId)
        )
      )
      .limit(1),
    db
      .select({ enabledPaymentMethods: carWashes.enabledPaymentMethods })
      .from(carWashes)
      .where(eq(carWashes.id, carWashId))
      .limit(1),
  ])

  if (!job) return fail("Wash not found.")
  if (job.status === "VOIDED") return fail("Voided washes cannot be updated.")

  if (
    !isPaymentMethodAllowed(
      parsed.data.paymentStatus,
      parseEnabledPaymentMethods(carWash?.enabledPaymentMethods),
      job.paymentStatus
    )
  ) {
    return fail("That payment method is turned off in Settings.")
  }

  const now = new Date()
  const customerPatch = {
    ...(parsed.data.customerName !== undefined
      ? { customerName: parsed.data.customerName }
      : {}),
    ...(parsed.data.customerPhone !== undefined
      ? { customerPhone: parsed.data.customerPhone }
      : {}),
    ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
  }
  await db
    .update(washJobs)
    .set(
      parsed.data.paymentStatus === "REMITTED"
        ? {
            remittedAt: job.remittedAt ?? now,
            updatedAt: now,
            ...customerPatch,
          }
        : {
            paymentStatus: parsed.data.paymentStatus,
            remittedAt:
              job.paymentStatus === "REMITTED"
                ? (job.remittedAt ?? now)
                : job.remittedAt,
            updatedAt: now,
            ...customerPatch,
          }
    )
    .where(and(eq(washJobs.id, job.id), eq(washJobs.carWashId, carWashId)))

  refreshOps()
  return ok(undefined)
}

export async function updateRemittance(input: unknown) {
  const { carWashId } = await requireCarWashSession()
  const parsed = z
    .object({
      washJobId: z.string().min(1),
      remitted: z.boolean(),
    })
    .safeParse(input)

  if (!parsed.success) return fail("Could not update remittance.")

  const [job] = await db
    .select()
    .from(washJobs)
    .where(
      and(
        eq(washJobs.id, parsed.data.washJobId),
        eq(washJobs.carWashId, carWashId)
      )
    )
    .limit(1)

  if (!job) return fail("Wash not found.")
  if (job.status === "VOIDED") return fail("Voided washes cannot be updated.")

  const now = new Date()
  await db
    .update(washJobs)
    .set({
      remittedAt: parsed.data.remitted ? (job.remittedAt ?? now) : null,
      paymentStatus:
        !parsed.data.remitted && job.paymentStatus === "REMITTED"
          ? "UNPAID"
          : job.paymentStatus,
      updatedAt: now,
    })
    .where(and(eq(washJobs.id, job.id), eq(washJobs.carWashId, carWashId)))

  refreshOps()
  return ok(undefined)
}
