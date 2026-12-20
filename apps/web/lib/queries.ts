import { and, desc, eq, gte, inArray, lte, ne } from "drizzle-orm"

import { db } from "@/db"
import {
  carWashes,
  equipment,
  expenses,
  vehicleCategories,
  washJobs,
  washWorkers,
  workers,
} from "@/db/schema"
import { kigaliDayRange, kigaliPeriodRange, kigaliToday } from "@/lib/dates"

export async function getActiveEquipment(carWashId: string) {
  return db
    .select()
    .from(equipment)
    .where(and(eq(equipment.carWashId, carWashId), eq(equipment.isActive, true)))
    .orderBy(equipment.name)
}

export async function getEquipmentBoardData(carWashId: string) {
  const items = await getActiveEquipment(carWashId)
  const [anyItem] = await db
    .select({ id: equipment.id })
    .from(equipment)
    .where(eq(equipment.carWashId, carWashId))
    .limit(1)

  return {
    items: items.map((item) => ({
      ...item,
      updatedAt: item.updatedAt.toISOString(),
    })),
    hasAnyEquipment: Boolean(anyItem),
  }
}

export async function getOutOfServiceEquipment(carWashId: string) {
  return db
    .select({
      id: equipment.id,
      name: equipment.name,
    })
    .from(equipment)
    .where(
      and(
        eq(equipment.carWashId, carWashId),
        eq(equipment.isActive, true),
        eq(equipment.status, "OUT_OF_SERVICE")
      )
    )
    .orderBy(equipment.name)
}

export async function getCarWash(carWashId: string) {
  const [carWash] = await db
    .select()
    .from(carWashes)
    .where(eq(carWashes.id, carWashId))
    .limit(1)
  return carWash ?? null
}

export async function getNewWashPageData(carWashId: string) {
  const carWash = await getCarWash(carWashId)
  const categories = await db
    .select()
    .from(vehicleCategories)
    .where(
      and(
        eq(vehicleCategories.carWashId, carWashId),
        eq(vehicleCategories.isActive, true)
      )
    )
  const staff = await db
    .select()
    .from(workers)
    .where(and(eq(workers.carWashId, carWashId), eq(workers.isActive, true)))

  return { carWash, categories, workers: staff }
}

export async function getQueueJobs(carWashId: string) {
  const { start, end } = kigaliDayRange()
  const jobs = await db
    .select()
    .from(washJobs)
    .where(
      and(
        eq(washJobs.carWashId, carWashId),
        gte(washJobs.startedAt, start),
        lte(washJobs.startedAt, end)
      )
    )
    .orderBy(desc(washJobs.startedAt))

  const jobIds = jobs.map((job) => job.id)
  const assignments =
    jobIds.length === 0
      ? []
      : await db
          .select({
            washJobId: washWorkers.washJobId,
            workerId: washWorkers.workerId,
            shareAmount: washWorkers.shareAmount,
            workerName: workers.name,
          })
          .from(washWorkers)
          .innerJoin(workers, eq(washWorkers.workerId, workers.id))
          .where(
            and(
              eq(washWorkers.carWashId, carWashId),
              inArray(washWorkers.washJobId, jobIds)
            )
          )

  return jobs.map((job) => ({
    ...job,
    startedAt: job.startedAt.toISOString(),
    completedAt: job.completedAt?.toISOString() ?? null,
    workers: assignments.filter((assignment) => assignment.washJobId === job.id),
  }))
}

export async function getWorkerDayBreakdown(carWashId: string, date = kigaliToday()) {
  const { start, end } = kigaliDayRange(date)
  const staff = await db
    .select()
    .from(workers)
    .where(eq(workers.carWashId, carWashId))
    .orderBy(workers.name)

  const jobs = await db
    .select()
    .from(washJobs)
    .where(
      and(
        eq(washJobs.carWashId, carWashId),
        gte(washJobs.startedAt, start),
        lte(washJobs.startedAt, end),
        ne(washJobs.status, "VOIDED")
      )
    )

  const jobIds = jobs.map((job) => job.id)
  const assignments =
    jobIds.length === 0
      ? []
      : await db
          .select()
          .from(washWorkers)
          .where(
            and(
              eq(washWorkers.carWashId, carWashId),
              inArray(washWorkers.washJobId, jobIds)
            )
          )

  const advances = await db
    .select()
    .from(expenses)
    .where(
      and(
        eq(expenses.carWashId, carWashId),
        eq(expenses.occurredOn, date),
        eq(expenses.type, "ADVANCE")
      )
    )

  return staff.map((worker) => {
    const workerAssignments = assignments.filter(
      (assignment) => assignment.workerId === worker.id
    )
    const workerJobs = workerAssignments
      .map((assignment) => jobs.find((job) => job.id === assignment.washJobId))
      .filter((job): job is NonNullable<typeof job> => Boolean(job))

    const earned = workerAssignments.reduce(
      (sum, assignment) => sum + assignment.shareAmount,
      0
    )

    const remittanceOwed = workerJobs.reduce((sum, job) => {
      if (job.settlementMode !== "OWNER_CUT") return sum
      if (job.paymentStatus === "REMITTED") return sum
      const teamSize = assignments.filter(
        (assignment) => assignment.washJobId === job.id
      ).length
      return sum + Math.round(job.ownerExpectedCut / Math.max(teamSize, 1))
    }, 0)

    const counterPayDue = workerAssignments.reduce((sum, assignment) => {
      const job = jobs.find((item) => item.id === assignment.washJobId)
      if (!job || job.settlementMode !== "PAY_AT_COUNTER") return sum
      if (assignment.settlementStatus !== "PENDING") return sum
      return sum + assignment.shareAmount
    }, 0)

    const advanceTotal = advances
      .filter(
        (expense) => expense.workerId === worker.id && !expense.settledAt
      )
      .reduce((sum, expense) => sum + expense.amount, 0)

    const net = counterPayDue - remittanceOwed - advanceTotal

    return {
      worker,
      cars: workerJobs.length,
      earned,
      remittanceOwed,
      advances: advanceTotal,
      counterPayDue,
      net,
      pendingAssignments: workerAssignments.filter(
        (assignment) => assignment.settlementStatus === "PENDING"
      ).length,
    }
  })
}

export async function getDailyReport(
  carWashId: string,
  from = kigaliToday(),
  to = from
) {
  const { start, end } = kigaliPeriodRange(from, to)
  const carWash = await getCarWash(carWashId)
  const jobs = await db
    .select()
    .from(washJobs)
    .where(
      and(
        eq(washJobs.carWashId, carWashId),
        gte(washJobs.startedAt, start),
        lte(washJobs.startedAt, end),
        ne(washJobs.status, "VOIDED")
      )
    )

  const jobIds = jobs.map((job) => job.id)
  const assignments =
    jobIds.length === 0
      ? []
      : await db
          .select()
          .from(washWorkers)
          .where(
            and(
              eq(washWorkers.carWashId, carWashId),
              inArray(washWorkers.washJobId, jobIds)
            )
          )

  const periodExpenses = await db
    .select()
    .from(expenses)
    .where(
      and(
        eq(expenses.carWashId, carWashId),
        gte(expenses.occurredOn, from),
        lte(expenses.occurredOn, to)
      )
    )
    .orderBy(desc(expenses.createdAt))

  const staff = await db
    .select()
    .from(workers)
    .where(eq(workers.carWashId, carWashId))

  const cash = jobs
    .filter((job) => job.paymentStatus === "CASH")
    .reduce((sum, job) => sum + job.chargedAmount, 0)
  const mobileMoney = jobs
    .filter(
      (job) =>
        job.paymentStatus === "MOMO" || job.paymentStatus === "AIRTEL_MONEY"
    )
    .reduce((sum, job) => sum + job.chargedAmount, 0)
  const pendingRemittances = jobs
    .filter(
      (job) =>
        job.settlementMode === "OWNER_CUT" && job.paymentStatus !== "REMITTED"
    )
    .reduce((sum, job) => sum + job.ownerExpectedCut, 0)
  const expenseTotal = periodExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  )

  const ownerTake = jobs.reduce((sum, job) => {
    const shares = assignments
      .filter((assignment) => assignment.washJobId === job.id)
      .reduce((shareSum, assignment) => shareSum + assignment.shareAmount, 0)

    if (job.settlementMode === "PAY_AT_COUNTER") {
      if (
        job.paymentStatus === "CASH" ||
        job.paymentStatus === "MOMO" ||
        job.paymentStatus === "AIRTEL_MONEY"
      ) {
        return sum + job.chargedAmount - shares
      }
      return sum
    }

    if (job.paymentStatus === "REMITTED") {
      return sum + job.ownerExpectedCut
    }
    return sum
  }, 0)

  const categoryMap = new Map<
    string,
    { name: string; cars: number; charged: number }
  >()
  for (const job of jobs) {
    const current = categoryMap.get(job.categoryName) ?? {
      name: job.categoryName,
      cars: 0,
      charged: 0,
    }
    current.cars += 1
    current.charged += job.chargedAmount
    categoryMap.set(job.categoryName, current)
  }

  return {
    carWash,
    from,
    to,
    date: to,
    jobs,
    expenses: periodExpenses,
    workers: staff,
    totals: {
      cars: jobs.length,
      cash,
      mobileMoney,
      pendingRemittances,
      expenses: expenseTotal,
      netOwnerProfit: ownerTake - expenseTotal,
    },
    categories: [...categoryMap.values()].sort((a, b) => b.cars - a.cars),
  }
}
