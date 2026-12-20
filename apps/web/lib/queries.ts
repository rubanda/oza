import { and, count, desc, eq, gte, inArray, lte, ne } from "drizzle-orm"

import { db } from "@/db"
import {
  carWashes,
  equipment,
  expenses,
  vehicleCategories,
  vehicles,
  washJobs,
  washWorkers,
  workers,
} from "@/db/schema"
import { kigaliDayRange, kigaliPeriodRange, kigaliToday } from "@/lib/dates"
import { isWashRemitted } from "@/lib/wash"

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

export async function getDashboardNavCounts(carWashId: string) {
  const { start, end } = kigaliDayRange()
  const [[queue], [staff], [alerts]] = await Promise.all([
    db
      .select({ value: count() })
      .from(washJobs)
      .where(
        and(
          eq(washJobs.carWashId, carWashId),
          eq(washJobs.status, "IN_PROGRESS"),
          gte(washJobs.startedAt, start),
          lte(washJobs.startedAt, end)
        )
      ),
    db
      .select({ value: count() })
      .from(workers)
      .where(and(eq(workers.carWashId, carWashId), eq(workers.isActive, true))),
    db
      .select({ value: count() })
      .from(equipment)
      .where(
        and(
          eq(equipment.carWashId, carWashId),
          eq(equipment.isActive, true),
          eq(equipment.status, "OUT_OF_SERVICE")
        )
      ),
  ])

  return {
    queue: Number(queue?.value ?? 0),
    workers: Number(staff?.value ?? 0),
    equipment: Number(alerts?.value ?? 0),
  }
}

export async function getNewWashPageData(carWashId: string) {
  const carWash = await getCarWash(carWashId)
  const [categories, staff, usageRows, recentVehicles, activeJobs, recentAssignments] =
    await Promise.all([
      db
        .select()
        .from(vehicleCategories)
        .where(
          and(
            eq(vehicleCategories.carWashId, carWashId),
            eq(vehicleCategories.isActive, true)
          )
        ),
      db
        .select()
        .from(workers)
        .where(and(eq(workers.carWashId, carWashId), eq(workers.isActive, true))),
      db
        .select({
          categoryId: washJobs.categoryId,
          uses: count(),
        })
        .from(washJobs)
        .where(
          and(eq(washJobs.carWashId, carWashId), ne(washJobs.status, "VOIDED"))
        )
        .groupBy(washJobs.categoryId),
      db
        .select({
          id: vehicles.id,
          plate: vehicles.plate,
          categoryId: vehicles.categoryId,
          visitCount: vehicles.visitCount,
          categoryName: vehicleCategories.name,
        })
        .from(vehicles)
        .leftJoin(
          vehicleCategories,
          eq(vehicles.categoryId, vehicleCategories.id)
        )
        .where(eq(vehicles.carWashId, carWashId))
        .orderBy(desc(vehicles.lastVisitAt), desc(vehicles.visitCount))
        .limit(8),
      db
        .select({ id: washJobs.id })
        .from(washJobs)
        .where(
          and(
            eq(washJobs.carWashId, carWashId),
            eq(washJobs.status, "IN_PROGRESS")
          )
        ),
      db
        .select({
          workerId: washWorkers.workerId,
        })
        .from(washWorkers)
        .innerJoin(washJobs, eq(washWorkers.washJobId, washJobs.id))
        .where(
          and(eq(washJobs.carWashId, carWashId), ne(washJobs.status, "VOIDED"))
        )
        .orderBy(desc(washJobs.startedAt))
        .limit(24),
    ])

  const usageByCategory = new Map(
    usageRows
      .filter((row) => row.categoryId)
      .map((row) => [row.categoryId as string, Number(row.uses)])
  )

  const rankedCategories = [...categories]
    .map((category) => ({
      ...category,
      uses: usageByCategory.get(category.id) ?? 0,
    }))
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name))

  const activeJobIds = activeJobs.map((job) => job.id)
  const busyAssignments =
    activeJobIds.length === 0
      ? []
      : await db
          .select({ workerId: washWorkers.workerId })
          .from(washWorkers)
          .where(
            and(
              eq(washWorkers.carWashId, carWashId),
              inArray(washWorkers.washJobId, activeJobIds)
            )
          )

  const activeJobsByWorker = new Map<string, number>()
  for (const assignment of busyAssignments) {
    activeJobsByWorker.set(
      assignment.workerId,
      (activeJobsByWorker.get(assignment.workerId) ?? 0) + 1
    )
  }

  const recentWorkerIds: string[] = []
  for (const assignment of recentAssignments) {
    if (!recentWorkerIds.includes(assignment.workerId)) {
      recentWorkerIds.push(assignment.workerId)
    }
  }

  const staffById = new Map(staff.map((worker) => [worker.id, worker]))
  const rankedIds = [
    ...recentWorkerIds.filter((id) => (activeJobsByWorker.get(id) ?? 0) === 0),
    ...staff
      .filter(
        (worker) =>
          !recentWorkerIds.includes(worker.id) &&
          (activeJobsByWorker.get(worker.id) ?? 0) === 0
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((worker) => worker.id),
    ...recentWorkerIds.filter((id) => (activeJobsByWorker.get(id) ?? 0) > 0),
    ...staff
      .filter(
        (worker) =>
          !recentWorkerIds.includes(worker.id) &&
          (activeJobsByWorker.get(worker.id) ?? 0) > 0
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((worker) => worker.id),
  ]

  const rankedWorkers = rankedIds
    .map((id) => staffById.get(id))
    .filter((worker): worker is NonNullable<typeof worker> => Boolean(worker))
    .map((worker) => ({
      ...worker,
      activeJobs: activeJobsByWorker.get(worker.id) ?? 0,
    }))

  return {
    carWash,
    categories: rankedCategories,
    workers: rankedWorkers,
    recentVehicles,
    suggestedWorkerIds: rankedWorkers.slice(0, 4).map((worker) => worker.id),
  }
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
    remittedAt: job.remittedAt?.toISOString() ?? null,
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

    const remittanceOwed = workerAssignments.reduce((sum, assignment) => {
      const job = jobs.find((item) => item.id === assignment.washJobId)
      if (!job || job.settlementMode !== "OWNER_CUT") return sum
      if (isWashRemitted(job)) return sum
      if (assignment.settlementStatus === "DEDUCTED") return sum
      const teamSize = assignments.filter(
        (item) => item.washJobId === job.id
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
        job.settlementMode === "OWNER_CUT" && !isWashRemitted(job)
    )
    .reduce((sum, job) => sum + job.ownerExpectedCut, 0)
  const expenseTotal = periodExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  )
  const gross = jobs.reduce((sum, job) => sum + job.chargedAmount, 0)
  const workerEarnings = assignments.reduce(
    (sum, assignment) => sum + assignment.shareAmount,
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

    if (isWashRemitted(job)) {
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
      gross,
      workerEarnings,
      netOwnerProfit: ownerTake - expenseTotal,
    },
    categories: [...categoryMap.values()].sort((a, b) => b.cars - a.cars),
  }
}
