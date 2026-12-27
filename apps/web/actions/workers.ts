"use server"

import { and, eq, gte, inArray, isNull, lte, ne } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { expenses, washJobs, washWorkers } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import { kigaliDayRange, kigaliToday } from "@/lib/dates"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireCarWashSession } from "@/lib/session"
import { isWashRemitted } from "@/lib/wash"

export async function settleWorker(input: unknown) {
  const { carWashId } = await requireCarWashSession()
  const parsed = z
    .object({
      workerId: z.string().min(1),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    })
    .safeParse(input)

  if (!parsed.success) return fail("Could not settle this worker.")

  const date = parsed.data.date ?? kigaliToday()
  const { start, end } = kigaliDayRange(date)

  const dayJobs = await db
    .select({
      id: washJobs.id,
      settlementMode: washJobs.settlementMode,
      paymentStatus: washJobs.paymentStatus,
      remittedAt: washJobs.remittedAt,
    })
    .from(washJobs)
    .where(
      and(
        eq(washJobs.carWashId, carWashId),
        gte(washJobs.startedAt, start),
        lte(washJobs.startedAt, end),
        ne(washJobs.status, "VOIDED")
      )
    )

  const ownerCutJobIds: string[] = []
  const counterJobIds: string[] = []
  const unremittedOwnerCutJobIds: string[] = []

  for (const job of dayJobs) {
    if (job.settlementMode === "OWNER_CUT") {
      ownerCutJobIds.push(job.id)
      if (!isWashRemitted(job)) {
        unremittedOwnerCutJobIds.push(job.id)
      }
    } else {
      counterJobIds.push(job.id)
    }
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
          eq(expenses.occurredOn, date),
          eq(expenses.type, "ADVANCE"),
          isNull(expenses.settledAt)
        )
      )

    if (unremittedOwnerCutJobIds.length > 0) {
      const remaining = await tx
        .select({
          washJobId: washWorkers.washJobId,
          settlementStatus: washWorkers.settlementStatus,
        })
        .from(washWorkers)
        .where(
          and(
            eq(washWorkers.carWashId, carWashId),
            inArray(washWorkers.washJobId, unremittedOwnerCutJobIds)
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
  return ok(undefined)
}
