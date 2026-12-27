import { cache } from "react"
import { and, count, desc, eq, gte, lte, ne, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  carWashes,
  equipment,
  equipmentEvents,
  expenses,
  vehicleCategories,
  vehicles,
  washJobs,
  washWorkers,
  workers,
} from "@/db/schema"
import {
  addKigaliDays,
  kigaliDayRange,
  kigaliPeriodRange,
  kigaliToday,
} from "@/lib/dates"
import { computeReportTotals } from "@/lib/report"
import { isWashRemitted } from "@/lib/wash"

export async function getActiveEquipment(carWashId: string) {
  return db
    .select()
    .from(equipment)
    .where(and(eq(equipment.carWashId, carWashId), eq(equipment.isActive, true)))
    .orderBy(equipment.name)
}

export async function getEquipmentBoardData(carWashId: string) {
  const [items, events] = await Promise.all([
    getActiveEquipment(carWashId),
    db
      .select({
        id: equipmentEvents.id,
        equipmentId: equipmentEvents.equipmentId,
        status: equipmentEvents.status,
        note: equipmentEvents.note,
        readingValue: equipmentEvents.readingValue,
        createdAt: equipmentEvents.createdAt,
      })
      .from(equipmentEvents)
      .innerJoin(equipment, eq(equipmentEvents.equipmentId, equipment.id))
      .where(
        and(
          eq(equipmentEvents.carWashId, carWashId),
          eq(equipment.carWashId, carWashId),
          eq(equipment.isActive, true)
        )
      )
      .orderBy(desc(equipmentEvents.createdAt))
      .limit(300),
  ])

  const hasAnyEquipment =
    items.length > 0
      ? true
      : Boolean(
          (
            await db
              .select({ id: equipment.id })
              .from(equipment)
              .where(eq(equipment.carWashId, carWashId))
              .limit(1)
          )[0]
        )

  const eventsByEquipmentId = new Map<
    string,
    {
      id: string
      status: (typeof equipmentEvents.$inferSelect)["status"]
      note: string
      readingValue: number | null
      createdAt: string
    }[]
  >()

  for (const event of events) {
    let list = eventsByEquipmentId.get(event.equipmentId)
    if (!list) {
      list = []
      eventsByEquipmentId.set(event.equipmentId, list)
    }
    list.push({
      id: event.id,
      status: event.status,
      note: event.note,
      readingValue: event.readingValue,
      createdAt: event.createdAt.toISOString(),
    })
  }

  return {
    items: items.map((item) => {
      const history = eventsByEquipmentId.get(item.id) ?? []

      if (
        history.length === 0 &&
        (item.note || item.status === "OUT_OF_SERVICE" || item.readingValue != null)
      ) {
        history.push({
          id: `${item.id}-current`,
          status: item.status,
          note: item.note,
          readingValue: item.readingValue,
          createdAt: item.updatedAt.toISOString(),
        })
      }

      return {
        ...item,
        updatedAt: item.updatedAt.toISOString(),
        history,
      }
    }),
    hasAnyEquipment,
  }
}

export const getOutOfServiceEquipment = cache(async (carWashId: string) => {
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
})

export const getCarWash = cache(async (carWashId: string) => {
  const [carWash] = await db
    .select()
    .from(carWashes)
    .where(eq(carWashes.id, carWashId))
    .limit(1)
  return carWash ?? null
})

export const getDashboardNavCounts = cache(async (carWashId: string) => {
  const { start, end } = kigaliDayRange()
  const [row] = await db
    .select({
      queue: sql<number>`(
        select count(*)::int from ${washJobs}
        where ${washJobs.carWashId} = ${carWashId}
          and ${washJobs.status} = 'IN_PROGRESS'
          and ${washJobs.startedAt} >= ${start}
          and ${washJobs.startedAt} <= ${end}
      )`,
      workers: sql<number>`(
        select count(*)::int from ${workers}
        where ${workers.carWashId} = ${carWashId}
          and ${workers.isActive} = true
      )`,
      equipment: sql<number>`(
        select count(*)::int from ${equipment}
        where ${equipment.carWashId} = ${carWashId}
          and ${equipment.isActive} = true
          and ${equipment.status} = 'OUT_OF_SERVICE'
      )`,
    })
    .from(carWashes)
    .where(eq(carWashes.id, carWashId))
    .limit(1)

  return {
    queue: Number(row?.queue ?? 0),
    workers: Number(row?.workers ?? 0),
    equipment: Number(row?.equipment ?? 0),
  }
})

export async function getNewWashPageData(carWashId: string) {
  const ninetyDaysAgo = kigaliDayRange(addKigaliDays(kigaliToday(), -89)).start
  const [
    carWash,
    categories,
    staff,
    usageRows,
    recentVehicles,
    busyAssignments,
    recentAssignments,
  ] = await Promise.all([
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
        and(
          eq(washJobs.carWashId, carWashId),
          ne(washJobs.status, "VOIDED"),
          gte(washJobs.startedAt, ninetyDaysAgo)
        )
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
      .select({ workerId: washWorkers.workerId })
      .from(washWorkers)
      .innerJoin(washJobs, eq(washWorkers.washJobId, washJobs.id))
      .where(
        and(
          eq(washWorkers.carWashId, carWashId),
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

  const activeJobsByWorker = new Map<string, number>()
  for (const assignment of busyAssignments) {
    activeJobsByWorker.set(
      assignment.workerId,
      (activeJobsByWorker.get(assignment.workerId) ?? 0) + 1
    )
  }

  const recentWorkerIds: string[] = []
  const recentWorkerSet = new Set<string>()
  for (const assignment of recentAssignments) {
    if (!recentWorkerSet.has(assignment.workerId)) {
      recentWorkerSet.add(assignment.workerId)
      recentWorkerIds.push(assignment.workerId)
    }
  }

  const staffById = new Map(staff.map((worker) => [worker.id, worker]))
  const rankedIds = [
    ...recentWorkerIds.filter((id) => (activeJobsByWorker.get(id) ?? 0) === 0),
    ...staff
      .filter(
        (worker) =>
          !recentWorkerSet.has(worker.id) &&
          (activeJobsByWorker.get(worker.id) ?? 0) === 0
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((worker) => worker.id),
    ...recentWorkerIds.filter((id) => (activeJobsByWorker.get(id) ?? 0) > 0),
    ...staff
      .filter(
        (worker) =>
          !recentWorkerSet.has(worker.id) &&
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
  const [jobs, assignments] = await Promise.all([
    db
      .select()
      .from(washJobs)
      .where(
        and(
          eq(washJobs.carWashId, carWashId),
          gte(washJobs.startedAt, start),
          lte(washJobs.startedAt, end)
        )
      )
      .orderBy(desc(washJobs.startedAt)),
    db
      .select({
        washJobId: washWorkers.washJobId,
        workerId: washWorkers.workerId,
        shareAmount: washWorkers.shareAmount,
        workerName: workers.name,
      })
      .from(washWorkers)
      .innerJoin(washJobs, eq(washWorkers.washJobId, washJobs.id))
      .innerJoin(workers, eq(washWorkers.workerId, workers.id))
      .where(
        and(
          eq(washWorkers.carWashId, carWashId),
          eq(washJobs.carWashId, carWashId),
          gte(washJobs.startedAt, start),
          lte(washJobs.startedAt, end)
        )
      ),
  ])

  const assignmentsByJobId = new Map<string, typeof assignments>()
  for (const assignment of assignments) {
    let list = assignmentsByJobId.get(assignment.washJobId)
    if (!list) {
      list = []
      assignmentsByJobId.set(assignment.washJobId, list)
    }
    list.push(assignment)
  }

  return jobs.map((job) => ({
    ...job,
    startedAt: job.startedAt.toISOString(),
    completedAt: job.completedAt?.toISOString() ?? null,
    remittedAt: job.remittedAt?.toISOString() ?? null,
    workers: assignmentsByJobId.get(job.id) ?? [],
  }))
}

type BreakdownJob = {
  id: string
  chargedAmount: number
  settlementMode: (typeof washJobs.$inferSelect)["settlementMode"]
  paymentStatus: (typeof washJobs.$inferSelect)["paymentStatus"]
  remittedAt: Date | null
}

type BreakdownAssignment = {
  washJobId: string
  workerId: string
  shareAmount: number
  settlementStatus: (typeof washWorkers.$inferSelect)["settlementStatus"]
}

type BreakdownAdvance = {
  workerId: string | null
  amount: number
  settledAt: Date | null
}

function computeWorkerDayBreakdown(
  staff: (typeof workers.$inferSelect)[],
  jobs: BreakdownJob[],
  assignments: BreakdownAssignment[],
  advances: BreakdownAdvance[]
) {
  const jobsById = new Map(jobs.map((job) => [job.id, job]))
  const jobShareTotals = new Map<string, { shareSum: number; teamSize: number }>()
  const assignmentsByWorkerId = new Map<string, BreakdownAssignment[]>()

  for (const assignment of assignments) {
    const agg = jobShareTotals.get(assignment.washJobId)
    if (agg) {
      agg.shareSum += assignment.shareAmount
      agg.teamSize += 1
    } else {
      jobShareTotals.set(assignment.washJobId, {
        shareSum: assignment.shareAmount,
        teamSize: 1,
      })
    }

    let list = assignmentsByWorkerId.get(assignment.workerId)
    if (!list) {
      list = []
      assignmentsByWorkerId.set(assignment.workerId, list)
    }
    list.push(assignment)
  }

  const ownerCutPerWorkerByJobId = new Map<string, number>()
  for (const job of jobs) {
    if (job.settlementMode !== "OWNER_CUT" || isWashRemitted(job)) continue
    const agg = jobShareTotals.get(job.id)
    if (!agg) continue
    const ownerCut = job.chargedAmount - agg.shareSum
    ownerCutPerWorkerByJobId.set(
      job.id,
      Math.round(ownerCut / Math.max(agg.teamSize, 1))
    )
  }

  const unsettledAdvancesByWorkerId = new Map<string, number>()
  for (const expense of advances) {
    if (!expense.workerId || expense.settledAt) continue
    unsettledAdvancesByWorkerId.set(
      expense.workerId,
      (unsettledAdvancesByWorkerId.get(expense.workerId) ?? 0) + expense.amount
    )
  }

  return staff.map((worker) => {
    const workerAssignments = assignmentsByWorkerId.get(worker.id) ?? []
    let cars = 0
    let earned = 0
    let remittanceOwed = 0
    let counterPayDue = 0
    let pendingAssignments = 0

    for (const assignment of workerAssignments) {
      earned += assignment.shareAmount
      if (assignment.settlementStatus === "PENDING") {
        pendingAssignments += 1
      }

      const job = jobsById.get(assignment.washJobId)
      if (!job) continue
      cars += 1

      if (
        job.settlementMode === "OWNER_CUT" &&
        !isWashRemitted(job) &&
        assignment.settlementStatus !== "DEDUCTED"
      ) {
        remittanceOwed += ownerCutPerWorkerByJobId.get(job.id) ?? 0
      } else if (
        job.settlementMode === "PAY_AT_COUNTER" &&
        assignment.settlementStatus === "PENDING"
      ) {
        counterPayDue += assignment.shareAmount
      }
    }

    const advanceTotal = unsettledAdvancesByWorkerId.get(worker.id) ?? 0
    const net = counterPayDue - remittanceOwed - advanceTotal

    return {
      worker,
      cars,
      earned,
      remittanceOwed,
      advances: advanceTotal,
      counterPayDue,
      net,
      pendingAssignments,
    }
  })
}

export async function getWorkerDayBreakdown(carWashId: string, date = kigaliToday()) {
  const { start, end } = kigaliDayRange(date)
  const [staff, jobs, assignments, advances] = await Promise.all([
    db
      .select()
      .from(workers)
      .where(eq(workers.carWashId, carWashId))
      .orderBy(workers.name),
    db
      .select({
        id: washJobs.id,
        chargedAmount: washJobs.chargedAmount,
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
      })
      .from(expenses)
      .where(
        and(
          eq(expenses.carWashId, carWashId),
          eq(expenses.occurredOn, date),
          eq(expenses.type, "ADVANCE")
        )
      ),
  ])

  return computeWorkerDayBreakdown(staff, jobs, assignments, advances)
}

export async function getDailyReport(
  carWashId: string,
  from = kigaliToday(),
  to = from
) {
  const { start, end } = kigaliPeriodRange(from, to)
  const [carWash, jobs, assignments, periodExpenses, staff] = await Promise.all([
    getCarWash(carWashId),
    db
      .select({
        id: washJobs.id,
        chargedAmount: washJobs.chargedAmount,
        ownerExpectedCut: washJobs.ownerExpectedCut,
        settlementMode: washJobs.settlementMode,
        status: washJobs.status,
        paymentStatus: washJobs.paymentStatus,
        remittedAt: washJobs.remittedAt,
        categoryName: washJobs.categoryName,
        serviceType: washJobs.serviceType,
        simonize: washJobs.simonize,
        simonizePrice: washJobs.simonizePrice,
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
      .select()
      .from(expenses)
      .where(
        and(
          eq(expenses.carWashId, carWashId),
          gte(expenses.occurredOn, from),
          lte(expenses.occurredOn, to)
        )
      )
      .orderBy(desc(expenses.createdAt)),
    db
      .select()
      .from(workers)
      .where(eq(workers.carWashId, carWashId))
      .orderBy(workers.name),
  ])

  const { totals, categories, services } = computeReportTotals(
    jobs,
    assignments,
    periodExpenses
  )

  const workerBreakdown =
    from === to
      ? computeWorkerDayBreakdown(
          staff,
          jobs,
          assignments,
          periodExpenses.filter((expense) => expense.type === "ADVANCE")
        )
      : []

  return {
    carWash,
    from,
    to,
    date: to,
    jobs,
    expenses: periodExpenses,
    workers: staff,
    totals,
    categories,
    services,
    workerBreakdown,
  }
}
