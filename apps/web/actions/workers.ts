"use server"

import { and, eq, inArray } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { z } from "zod"

import { db } from "@/db"
import { expenses, washJobs, washWorkers } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import { kigaliDayRange, kigaliToday } from "@/lib/dates"
import { requireCarWashSession } from "@/lib/session"
import { isWashRemitted } from "@/lib/wash"

export async function settleWorker(input: unknown) {
  const { carWashId } = await requireCarWashSession()
  const parsed = z
    .object({
      workerId: z.string().min(1),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    })
    .safeParse(input)

  if (!parsed.success) return fail("Could not settle this worker.")

  const date = parsed.data.date ?? kigaliToday()
  const { start, end } = kigaliDayRange(date)

  const jobs = await db
    .select()
    .from(washJobs)
    .where(and(eq(washJobs.carWashId, carWashId)))

  const dayJobIds = jobs
    .filter(
      (job) =>
        job.startedAt >= start &&
        job.startedAt <= end &&
        job.status !== "VOIDED"
    )
    .map((job) => job.id)

  if (dayJobIds.length > 0) {
    const assignments = await db
      .select()
      .from(washWorkers)
      .where(
        and(
          eq(washWorkers.carWashId, carWashId),
          eq(washWorkers.workerId, parsed.data.workerId),
          inArray(washWorkers.washJobId, dayJobIds)
        )
      )

    for (const assignment of assignments) {
      const job = jobs.find((item) => item.id === assignment.washJobId)
      if (!job) continue
      await db
        .update(washWorkers)
        .set({
          settlementStatus:
            job.settlementMode === "OWNER_CUT" ? "DEDUCTED" : "PAID",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(washWorkers.id, assignment.id),
            eq(washWorkers.carWashId, carWashId)
          )
        )
    }
  }

  const advances = await db
    .select()
    .from(expenses)
    .where(
      and(
        eq(expenses.carWashId, carWashId),
        eq(expenses.workerId, parsed.data.workerId),
        eq(expenses.occurredOn, date),
        eq(expenses.type, "ADVANCE")
      )
    )

  for (const advance of advances) {
    if (advance.settledAt) continue
    await db
      .update(expenses)
      .set({ settledAt: new Date(), updatedAt: new Date() })
      .where(and(eq(expenses.id, advance.id), eq(expenses.carWashId, carWashId)))
  }

  if (dayJobIds.length > 0) {
    const remaining = await db
      .select()
      .from(washWorkers)
      .where(
        and(
          eq(washWorkers.carWashId, carWashId),
          inArray(washWorkers.washJobId, dayJobIds)
        )
      )

    const now = new Date()
    for (const job of jobs) {
      if (!dayJobIds.includes(job.id)) continue
      if (job.settlementMode !== "OWNER_CUT") continue
      if (isWashRemitted(job)) continue
      const jobAssignments = remaining.filter(
        (assignment) => assignment.washJobId === job.id
      )
      if (
        jobAssignments.length > 0 &&
        jobAssignments.every(
          (assignment) => assignment.settlementStatus === "DEDUCTED"
        )
      ) {
        await db
          .update(washJobs)
          .set({ remittedAt: now, updatedAt: now })
          .where(and(eq(washJobs.id, job.id), eq(washJobs.carWashId, carWashId)))
      }
    }
  }

  revalidatePath("/dashboard", "layout")
  revalidatePath("/dashboard/workers")
  revalidatePath("/dashboard/queue")
  revalidatePath("/dashboard/report")
  return ok(undefined)
}
