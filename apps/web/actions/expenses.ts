"use server"

import { and, eq, gte } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { expenses, workers } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import { EXPENSE_TYPES } from "@/lib/constants"
import { kigaliToday } from "@/lib/dates"
import { claimIdempotencyKey } from "@/lib/idempotency"
import { createId } from "@/lib/ids"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireCarWashSession } from "@/lib/session"

const expenseSchema = z.object({
  type: z.enum(EXPENSE_TYPES),
  customName: z.string().trim().max(80).default(""),
  amount: z.number().int().positive(),
  workerId: z.string().optional(),
  note: z.string().trim().max(200).default(""),
  occurredOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
})

export async function createExpense(input: unknown) {
  const { carWashId, user } = await requireCarWashSession()
  const parsed = expenseSchema.safeParse(input)
  if (!parsed.success) return fail("Check the expense details and try again.")

  if (parsed.data.type === "OTHER" && !parsed.data.customName) {
    return fail("Enter a name for this expense.")
  }

  if (parsed.data.type === "ADVANCE" && !parsed.data.workerId) {
    return fail("Choose the worker who received this advance.")
  }

  const occurredOn = parsed.data.occurredOn ?? kigaliToday()
  const idempotencyKey =
    parsed.data.idempotencyKey ??
    (parsed.data.type === "ADVANCE" && parsed.data.workerId
      ? `expense:${carWashId}:${parsed.data.type}:${parsed.data.workerId}:${parsed.data.amount}:${occurredOn}`
      : undefined)

  const claim = claimIdempotencyKey(
    idempotencyKey ? `${carWashId}:${idempotencyKey}` : undefined
  )
  if (claim.duplicate) {
    revalidateDashboard()
    return ok(undefined)
  }

  if (parsed.data.workerId) {
    const [worker] = await db
      .select()
      .from(workers)
      .where(
        and(
          eq(workers.id, parsed.data.workerId),
          eq(workers.carWashId, carWashId)
        )
      )
      .limit(1)
    if (!worker) return fail("Worker not found.")
  }

  // DB-level guard: identical advance within 30s (covers multi-instance races).
  if (parsed.data.type === "ADVANCE" && parsed.data.workerId) {
    const since = new Date(Date.now() - 30_000)
    const [recent] = await db
      .select({ id: expenses.id })
      .from(expenses)
      .where(
        and(
          eq(expenses.carWashId, carWashId),
          eq(expenses.type, "ADVANCE"),
          eq(expenses.workerId, parsed.data.workerId),
          eq(expenses.amount, parsed.data.amount),
          eq(expenses.occurredOn, occurredOn),
          gte(expenses.createdAt, since)
        )
      )
      .limit(1)
    if (recent) {
      revalidateDashboard()
      return ok(undefined)
    }
  }

  await db.insert(expenses).values({
    id: createId(),
    carWashId,
    type: parsed.data.type,
    customName: parsed.data.type === "OTHER" ? parsed.data.customName : "",
    amount: parsed.data.amount,
    workerId: parsed.data.workerId,
    note: parsed.data.note,
    occurredOn,
    createdByUserId: user.id,
  })

  revalidateDashboard()
  return ok(undefined)
}

export async function deleteExpense(input: unknown) {
  const { carWashId } = await requireCarWashSession()
  const parsed = z.object({ expenseId: z.string().min(1) }).safeParse(input)
  if (!parsed.success) return fail("Could not delete this expense.")

  const [expense] = await db
    .select()
    .from(expenses)
    .where(
      and(
        eq(expenses.id, parsed.data.expenseId),
        eq(expenses.carWashId, carWashId)
      )
    )
    .limit(1)

  if (!expense) return fail("Expense not found.")

  await db
    .delete(expenses)
    .where(and(eq(expenses.id, expense.id), eq(expenses.carWashId, carWashId)))

  revalidateDashboard()
  return ok(undefined)
}
