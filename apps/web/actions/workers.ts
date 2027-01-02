"use server"

import { and, eq, gte, inArray, isNull, lte, ne } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { carWashes, expenses, washJobs, washWorkers, workers } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import { formatKigaliPeriod, kigaliPeriodRange, kigaliToday } from "@/lib/dates"
import { claimIdempotencyKey } from "@/lib/idempotency"
import { formatRwf } from "@/lib/money"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireCarWashSession } from "@/lib/session"
import {
  computeWorkerSettlementBreakdown,
  formatSettlementConfirmation,
  resolveWorkerSettlementPeriod,
  settlementPeriodBounds,
  type CreditWashPolicy,
  type SettlementPeriod,
} from "@/lib/settlement"
import { isWashRemitted } from "@/lib/wash"

async function loadSettlementContext(carWashId: string, workerId: string) {
  const [[carWash], [worker]] = await Promise.all([
    db
      .select({
        settlementPeriod: carWashes.settlementPeriod,
        creditWashPolicy: carWashes.creditWashPolicy,
      })
      .from(carWashes)
      .where(eq(carWashes.id, carWashId))
      .limit(1),
    db
      .select({
        id: workers.id,
        name: workers.name,
        settlementPeriod: workers.settlementPeriod,
      })
      .from(workers)
      .where(and(eq(workers.id, workerId), eq(workers.carWashId, carWashId)))
      .limit(1),
  ])

  if (!carWash || !worker) return null

  const period = resolveWorkerSettlementPeriod(
    carWash.settlementPeriod as SettlementPeriod,
    worker.settlementPeriod as SettlementPeriod | null
  )

  return {
    worker,
    period,
    creditPolicy: carWash.creditWashPolicy as CreditWashPolicy,
  }
}

async function loadPeriodSettlementData(
  carWashId: string,
  workerId: string,
  from: string,
  to: string,
  creditPolicy: CreditWashPolicy
) {
  const { start, end } = kigaliPeriodRange(from, to)
  const [jobs, assignments, advances] = await Promise.all([
    db
      .select({
        id: washJobs.id,
        chargedAmount: washJobs.chargedAmount,
        settlementMode: washJobs.settlementMode,
        paymentStatus: washJobs.paymentStatus,
        remittedAt: washJobs.remittedAt,
        status: washJobs.status,
      })
      .from(washJobs)
      .where(
        and(
          eq(washJobs.carWashId, carWashId),
          gte(washJobs.startedAt, start),
          lte(washJobs.startedAt, end),
          ne(washJobs.status, "VOIDED")
        )
      ),
    db
      .select({
        washJobId: washWorkers.washJobId,
        workerId: washWorkers.workerId,
        shareAmount: washWorkers.shareAmount,
        settlementStatus: washWorkers.settlementStatus,
      })
      .from(washWorkers)
      .innerJoin(washJobs, eq(washWorkers.washJobId, washJobs.id))
      .where(
        and(
          eq(washWorkers.carWashId, carWashId),
          eq(washJobs.carWashId, carWashId),
          gte(washJobs.startedAt, start),
          lte(washJobs.startedAt, end),
          ne(washJobs.status, "VOIDED")
        )
      ),
    db
      .select({
        workerId: expenses.workerId,
        amount: expenses.amount,
        settledAt: expenses.settledAt,
        occurredOn: expenses.occurredOn,
      })
      .from(expenses)
      .where(
        and(
          eq(expenses.carWashId, carWashId),
          eq(expenses.workerId, workerId),
          eq(expenses.type, "ADVANCE"),
          isNull(expenses.settledAt),
          gte(expenses.occurredOn, from),
          lte(expenses.occurredOn, to)
        )
      ),
  ])

  const breakdown = computeWorkerSettlementBreakdown(
    workerId,
    jobs,
    assignments,
    advances,
    creditPolicy
  )

  return { jobs, assignments, advances, breakdown, start, end, from, to }
}

export async function previewSettleWorker(input: unknown) {
  const { carWashId } = await requireCarWashSession()
  const parsed = z
    .object({
      workerId: z.string().min(1),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      from: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      to: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    })
    .safeParse(input)

  if (!parsed.success) return fail("Could not preview this settlement.")

  const context = await loadSettlementContext(carWashId, parsed.data.workerId)
  if (!context) return fail("Worker not found.")

  const anchor = parsed.data.date ?? kigaliToday()
  const bounds =
    parsed.data.from && parsed.data.to
      ? { from: parsed.data.from, to: parsed.data.to }
      : settlementPeriodBounds(context.period, anchor)

  const data = await loadPeriodSettlementData(
    carWashId,
    parsed.data.workerId,
    bounds.from,
    bounds.to,
    context.creditPolicy
  )

  const periodLabel = formatKigaliPeriod(bounds.from, bounds.to)
  const confirmation = formatSettlementConfirmation({
    workerName: context.worker.name,
    periodLabel,
    remittanceOwed: data.breakdown.remittanceOwed,
    advances: data.breakdown.advances,
    counterPayDue: data.breakdown.counterPayDue,
    deferredCreditCut: data.breakdown.deferredCreditCut,
    net: data.breakdown.net,
    formatMoney: formatRwf,
  })

  return ok({
    ...data.breakdown,
    workerId: parsed.data.workerId,
    workerName: context.worker.name,
    period: context.period,
    from: bounds.from,
    to: bounds.to,
    periodLabel,
    confirmation,
  })
}

export async function settleWorker(input: unknown) {
  const { carWashId } = await requireCarWashSession()
  const parsed = z
    .object({
      workerId: z.string().min(1),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      from: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      to: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      confirmed: z.boolean().optional(),
      idempotencyKey: z.string().trim().min(8).max(80).optional(),
    })
    .safeParse(input)

  if (!parsed.success) return fail("Could not settle this worker.")

  const context = await loadSettlementContext(carWashId, parsed.data.workerId)
  if (!context) return fail("Worker not found.")

  const anchor = parsed.data.date ?? kigaliToday()
  const bounds =
    parsed.data.from && parsed.data.to
      ? { from: parsed.data.from, to: parsed.data.to }
      : settlementPeriodBounds(context.period, anchor)

  const claim = claimIdempotencyKey(
    parsed.data.idempotencyKey
      ? `settle:${carWashId}:${parsed.data.idempotencyKey}`
      : `settle:${carWashId}:${parsed.data.workerId}:${bounds.from}:${bounds.to}`
  )
  if (claim.duplicate) {
    revalidateDashboard()
    return ok({
      from: bounds.from,
      to: bounds.to,
      remittanceOwed: 0,
      advances: 0,
      deferredCreditCut: 0,
      net: 0,
      duplicate: true as const,
    })
  }

  const data = await loadPeriodSettlementData(
    carWashId,
    parsed.data.workerId,
    bounds.from,
    bounds.to,
    context.creditPolicy
  )

  const ownerCutJobIds = data.breakdown.settleableOwnerCutJobIds
  const counterJobIds = data.breakdown.settleableCounterJobIds

  // Already settled — treat as success so double-taps do not error.
  if (
    ownerCutJobIds.length === 0 &&
    counterJobIds.length === 0 &&
    data.breakdown.advances === 0
  ) {
    revalidateDashboard()
    return ok({
      from: bounds.from,
      to: bounds.to,
      remittanceOwed: 0,
      advances: 0,
      deferredCreditCut: data.breakdown.deferredCreditCut,
      net: data.breakdown.net,
    })
  }

  const now = new Date()

  await db.transaction(async (tx) => {
    if (ownerCutJobIds.length > 0) {
      await tx
        .update(washWorkers)
        .set({ settlementStatus: "DEDUCTED", updatedAt: now })
        .where(
          and(
            eq(washWorkers.carWashId, carWashId),
            eq(washWorkers.workerId, parsed.data.workerId),
            inArray(washWorkers.washJobId, ownerCutJobIds)
          )
        )
    }

    if (counterJobIds.length > 0) {
      await tx
        .update(washWorkers)
        .set({ settlementStatus: "PAID", updatedAt: now })
        .where(
          and(
            eq(washWorkers.carWashId, carWashId),
            eq(washWorkers.workerId, parsed.data.workerId),
            inArray(washWorkers.washJobId, counterJobIds)
          )
        )
    }

    await tx
      .update(expenses)
      .set({ settledAt: now, updatedAt: now })
      .where(
        and(
          eq(expenses.carWashId, carWashId),
          eq(expenses.workerId, parsed.data.workerId),
          eq(expenses.type, "ADVANCE"),
          isNull(expenses.settledAt),
          gte(expenses.occurredOn, bounds.from),
          lte(expenses.occurredOn, bounds.to)
        )
      )

    if (ownerCutJobIds.length > 0) {
      const remaining = await tx
        .select({
          washJobId: washWorkers.washJobId,
          settlementStatus: washWorkers.settlementStatus,
        })
        .from(washWorkers)
        .where(
          and(
            eq(washWorkers.carWashId, carWashId),
            inArray(washWorkers.washJobId, ownerCutJobIds)
          )
        )

      const statusesByJobId = new Map<string, string[]>()
      for (const assignment of remaining) {
        let statuses = statusesByJobId.get(assignment.washJobId)
        if (!statuses) {
          statuses = []
          statusesByJobId.set(assignment.washJobId, statuses)
        }
        statuses.push(assignment.settlementStatus)
      }

      const newlyRemittedJobIds: string[] = []
      for (const [jobId, statuses] of statusesByJobId) {
        const job = data.jobs.find((row) => row.id === jobId)
        if (!job || isWashRemitted(job)) continue
        if (
          statuses.length > 0 &&
          statuses.every((status) => status === "DEDUCTED")
        ) {
          newlyRemittedJobIds.push(jobId)
        }
      }

      if (newlyRemittedJobIds.length > 0) {
        await tx
          .update(washJobs)
          .set({ remittedAt: now, updatedAt: now })
          .where(
            and(
              eq(washJobs.carWashId, carWashId),
              inArray(washJobs.id, newlyRemittedJobIds)
            )
          )
      }
    }
  })

  revalidateDashboard()
  return ok({
    from: bounds.from,
    to: bounds.to,
    remittanceOwed: data.breakdown.remittanceOwed,
    advances: data.breakdown.advances,
    deferredCreditCut: data.breakdown.deferredCreditCut,
    net: data.breakdown.net,
  })
}
