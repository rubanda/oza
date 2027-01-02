import { unstable_cache } from "next/cache"
import { cache } from "react"
import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm"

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
  toKigaliDate,
} from "@/lib/dates"
import {
  computeDailyCarsSeries,
  computeHourlyCarsSeries,
  computeReportTotals,
  type ReportPendingWorker,
} from "@/lib/report"
import { DASHBOARD_CACHE_TAG } from "@/lib/revalidate-dashboard"
import {
  computeWorkerSettlementBreakdown,
  ownerCutCountsTowardRemittance,
  resolveWorkerSettlementPeriod,
  settlementPeriodBounds,
  type CreditWashPolicy,
  type SettlementPeriod,
} from "@/lib/settlement"
import { isWashRemitted } from "@/lib/wash"
import {
  workerHasUnsettledBalance,
  type WorkerUnsettledDay,
} from "@/lib/workers"

export async function getActiveEquipment(carWashId: string) {
  return db
    .select()
    .from(equipment)
    .where(and(eq(equipment.carWashId, carWashId), eq(equipment.isActive, true)))
    .orderBy(equipment.name)
}

export async function getEquipmentBoardData(carWashId: string) {
  const [items, events, anyEquipment] = await Promise.all([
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
    db
      .select({ id: equipment.id })
      .from(equipment)
      .where(eq(equipment.carWashId, carWashId))
      .limit(1),
  ])

  const hasAnyEquipment = items.length > 0 || Boolean(anyEquipment[0])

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

async function loadDashboardNavCounts(carWashId: string, day: string) {
  const { start, end } = kigaliDayRange(day)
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
}

export const getDashboardNavCounts = cache(async (carWashId: string) => {
  const day = kigaliToday()
  return unstable_cache(
    () => loadDashboardNavCounts(carWashId, day),
    ["dashboard-nav-counts", carWashId, day],
    { tags: [DASHBOARD_CACHE_TAG], revalidate: 15 }
  )()
})

export const getNewWashPageData = cache(async (carWashId: string) => {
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
        and(
          eq(washJobs.carWashId, carWashId),
          ne(washJobs.status, "VOIDED"),
          gte(washJobs.startedAt, ninetyDaysAgo)
        )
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
    .sort((a, b) => {
      if (b.uses !== a.uses) return b.uses - a.uses
      const aGeneric = a.make === "" ? 0 : 1
      const bGeneric = b.make === "" ? 0 : 1
      if (aGeneric !== bGeneric) return aGeneric - bGeneric
      return a.name.localeCompare(b.name)
    })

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
})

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
  status?: (typeof washJobs.$inferSelect)["status"]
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
  advances: BreakdownAdvance[],
  creditPolicy: CreditWashPolicy = "EXCLUDE_UNTIL_PAID"
) {
  return staff.map((worker) => {
    const breakdown = computeWorkerSettlementBreakdown(
      worker.id,
      jobs,
      assignments,
      advances,
      creditPolicy
    )
    return {
      worker,
      cars: breakdown.cars,
      earned: breakdown.earned,
      remittanceOwed: breakdown.remittanceOwed,
      deferredCreditCut: breakdown.deferredCreditCut,
      advances: breakdown.advances,
      counterPayDue: breakdown.counterPayDue,
      net: breakdown.net,
      pendingAssignments: breakdown.pendingAssignments,
    }
  })
}

export async function getWorkerDayBreakdown(carWashId: string, date = kigaliToday()) {
  const { start, end } = kigaliDayRange(date)
  const [carWash, staff, jobs, assignments, advances] = await Promise.all([
    getCarWash(carWashId),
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

  const creditPolicy =
    (carWash?.creditWashPolicy as CreditWashPolicy | undefined) ??
    "EXCLUDE_UNTIL_PAID"

  return computeWorkerDayBreakdown(
    staff,
    jobs,
    assignments,
    advances,
    creditPolicy
  )
}

export async function getWorkersBoardData(
  carWashId: string,
  date = kigaliToday()
) {
  const carWash = await getCarWash(carWashId)
  const creditPolicy =
    (carWash?.creditWashPolicy as CreditWashPolicy | undefined) ??
    "EXCLUDE_UNTIL_PAID"
  const defaultPeriod =
    (carWash?.settlementPeriod as SettlementPeriod | undefined) ?? "DAILY"

  // Use the widest period among workers so one query covers everyone's window.
  const staff = await db
    .select()
    .from(workers)
    .where(eq(workers.carWashId, carWashId))
    .orderBy(workers.name)

  const workerPeriods = new Map<string, SettlementPeriod>()
  let widestFrom = date
  let widestTo = date
  for (const worker of staff) {
    const period = resolveWorkerSettlementPeriod(
      defaultPeriod,
      worker.settlementPeriod as SettlementPeriod | null
    )
    workerPeriods.set(worker.id, period)
    const bounds = settlementPeriodBounds(period, date)
    if (bounds.from < widestFrom) widestFrom = bounds.from
    if (bounds.to > widestTo) widestTo = bounds.to
  }

  const periodRange = kigaliPeriodRange(widestFrom, widestTo)
  const outsidePeriod = or(
    lt(washJobs.startedAt, periodRange.start),
    gt(washJobs.startedAt, periodRange.end)
  )

  const [
    periodJobs,
    periodAssignments,
    periodAdvances,
    otherUnremittedOwnerCutJobs,
    otherPendingCounterJobs,
    otherUnsettledAdvances,
  ] = await Promise.all([
    db
      .select({
        id: washJobs.id,
        chargedAmount: washJobs.chargedAmount,
        settlementMode: washJobs.settlementMode,
        paymentStatus: washJobs.paymentStatus,
        remittedAt: washJobs.remittedAt,
        status: washJobs.status,
        startedAt: washJobs.startedAt,
      })
      .from(washJobs)
      .where(
        and(
          eq(washJobs.carWashId, carWashId),
          gte(washJobs.startedAt, periodRange.start),
          lte(washJobs.startedAt, periodRange.end),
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
          gte(washJobs.startedAt, periodRange.start),
          lte(washJobs.startedAt, periodRange.end),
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
          eq(expenses.type, "ADVANCE"),
          gte(expenses.occurredOn, widestFrom),
          lte(expenses.occurredOn, widestTo)
        )
      ),
    db
      .select({
        id: washJobs.id,
        chargedAmount: washJobs.chargedAmount,
        settlementMode: washJobs.settlementMode,
        paymentStatus: washJobs.paymentStatus,
        remittedAt: washJobs.remittedAt,
        status: washJobs.status,
        startedAt: washJobs.startedAt,
      })
      .from(washJobs)
      .where(
        and(
          eq(washJobs.carWashId, carWashId),
          outsidePeriod,
          ne(washJobs.status, "VOIDED"),
          eq(washJobs.settlementMode, "OWNER_CUT"),
          isNull(washJobs.remittedAt),
          ne(washJobs.paymentStatus, "REMITTED")
        )
      ),
    db
      .select({
        id: washJobs.id,
        chargedAmount: washJobs.chargedAmount,
        settlementMode: washJobs.settlementMode,
        paymentStatus: washJobs.paymentStatus,
        remittedAt: washJobs.remittedAt,
        status: washJobs.status,
        startedAt: washJobs.startedAt,
      })
      .from(washJobs)
      .innerJoin(washWorkers, eq(washWorkers.washJobId, washJobs.id))
      .where(
        and(
          eq(washJobs.carWashId, carWashId),
          eq(washWorkers.carWashId, carWashId),
          outsidePeriod,
          ne(washJobs.status, "VOIDED"),
          eq(washJobs.settlementMode, "PAY_AT_COUNTER"),
          eq(washWorkers.settlementStatus, "PENDING")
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
          eq(expenses.type, "ADVANCE"),
          isNull(expenses.settledAt),
          or(lt(expenses.occurredOn, widestFrom), gt(expenses.occurredOn, widestTo))
        )
      ),
  ])

  const otherJobsById = new Map<
    string,
    (typeof otherUnremittedOwnerCutJobs)[number]
  >()
  for (const job of otherUnremittedOwnerCutJobs) {
    // Skip deferred credit under exclude policy — not settleable yet.
    if (!ownerCutCountsTowardRemittance(job, creditPolicy)) continue
    otherJobsById.set(job.id, job)
  }
  for (const job of otherPendingCounterJobs) {
    otherJobsById.set(job.id, job)
  }
  const otherJobs = [...otherJobsById.values()]
  const otherJobIds = otherJobs.map((job) => job.id)

  const otherAssignments =
    otherJobIds.length > 0
      ? await db
          .select({
            washJobId: washWorkers.washJobId,
            workerId: washWorkers.workerId,
            shareAmount: washWorkers.shareAmount,
            settlementStatus: washWorkers.settlementStatus,
          })
          .from(washWorkers)
          .where(
            and(
              eq(washWorkers.carWashId, carWashId),
              inArray(washWorkers.washJobId, otherJobIds)
            )
          )
      : []

  const otherUnsettledByWorkerId = new Map<string, WorkerUnsettledDay[]>()

  for (const worker of staff) {
    const period = workerPeriods.get(worker.id) ?? defaultPeriod
    const currentBounds = settlementPeriodBounds(period, date)

    // Group outside activity by that worker's settlement period key (period start).
    const buckets = new Map<
      string,
      {
        from: string
        to: string
        jobs: typeof otherJobs
        advances: typeof otherUnsettledAdvances
      }
    >()

    for (const job of otherJobs) {
      const jobDate = toKigaliDate(job.startedAt)
      const bounds = settlementPeriodBounds(period, jobDate)
      if (bounds.from === currentBounds.from) continue
      const key = bounds.from
      let bucket = buckets.get(key)
      if (!bucket) {
        bucket = { from: bounds.from, to: bounds.to, jobs: [], advances: [] }
        buckets.set(key, bucket)
      }
      bucket.jobs.push(job)
    }

    for (const advance of otherUnsettledAdvances) {
      if (advance.workerId !== worker.id) continue
      const bounds = settlementPeriodBounds(period, advance.occurredOn)
      if (bounds.from === currentBounds.from) continue
      const key = bounds.from
      let bucket = buckets.get(key)
      if (!bucket) {
        bucket = { from: bounds.from, to: bounds.to, jobs: [], advances: [] }
        buckets.set(key, bucket)
      }
      bucket.advances.push(advance)
    }

    const unsettled: WorkerUnsettledDay[] = []
    const sortedKeys = [...buckets.keys()].sort((a, b) => b.localeCompare(a))
    for (const key of sortedKeys) {
      const bucket = buckets.get(key)!
      const jobIds = new Set(bucket.jobs.map((job) => job.id))
      const assignmentsForBucket = otherAssignments.filter((assignment) =>
        jobIds.has(assignment.washJobId)
      )
      const [row] = computeWorkerDayBreakdown(
        [worker],
        bucket.jobs,
        assignmentsForBucket,
        bucket.advances,
        creditPolicy
      )
      if (!row || !workerHasUnsettledBalance(row)) continue
      unsettled.push({
        date: bucket.from,
        to: bucket.to === bucket.from ? undefined : bucket.to,
        cars: row.cars,
        earned: row.earned,
        remittanceOwed: row.remittanceOwed,
        deferredCreditCut: row.deferredCreditCut,
        advances: row.advances,
        counterPayDue: row.counterPayDue,
        net: row.net,
      })
    }
    otherUnsettledByWorkerId.set(worker.id, unsettled)
  }

  const rows = staff.map((worker) => {
    const period = workerPeriods.get(worker.id) ?? defaultPeriod
    const bounds = settlementPeriodBounds(period, date)
    const jobsForWorkerPeriod = periodJobs.filter((job) => {
      const jobDate = toKigaliDate(job.startedAt)
      return jobDate >= bounds.from && jobDate <= bounds.to
    })
    const jobIds = new Set(jobsForWorkerPeriod.map((job) => job.id))
    const assignmentsForPeriod = periodAssignments.filter((assignment) =>
      jobIds.has(assignment.washJobId)
    )
    const advancesForPeriod = periodAdvances.filter(
      (advance) =>
        advance.occurredOn >= bounds.from && advance.occurredOn <= bounds.to
    )
    const [row] = computeWorkerDayBreakdown(
      [worker],
      jobsForWorkerPeriod,
      assignmentsForPeriod,
      advancesForPeriod,
      creditPolicy
    )

    return {
      worker,
      cars: row?.cars ?? 0,
      earned: row?.earned ?? 0,
      remittanceOwed: row?.remittanceOwed ?? 0,
      deferredCreditCut: row?.deferredCreditCut ?? 0,
      advances: row?.advances ?? 0,
      counterPayDue: row?.counterPayDue ?? 0,
      net: row?.net ?? 0,
      pendingAssignments: row?.pendingAssignments ?? 0,
      settlementPeriod: period,
      periodFrom: bounds.from,
      periodTo: bounds.to,
      otherUnsettledDays: otherUnsettledByWorkerId.get(worker.id) ?? [],
    }
  })

  return {
    date,
    settlementPeriod: defaultPeriod,
    creditWashPolicy: creditPolicy,
    periodFrom: widestFrom,
    periodTo: widestTo,
    rows,
  }
}

export async function getDailyReport(
  carWashId: string,
  from = kigaliToday(),
  to = from
) {
  const { start, end } = kigaliPeriodRange(from, to)
  const isSingleDay = from === to
  const chartFrom = isSingleDay ? addKigaliDays(to, -6) : from
  const chartStart = isSingleDay ? kigaliDayRange(chartFrom).start : start
  const [carWash, jobs, assignments, periodExpenses, staff, trendJobs] =
    await Promise.all([
      getCarWash(carWashId),
      db
        .select({
          id: washJobs.id,
          plate: washJobs.plate,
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
          customerName: washJobs.customerName,
          customerPhone: washJobs.customerPhone,
          notes: washJobs.notes,
          startedAt: washJobs.startedAt,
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
      isSingleDay
        ? db
            .select({
              startedAt: washJobs.startedAt,
              chargedAmount: washJobs.chargedAmount,
            })
            .from(washJobs)
            .where(
              and(
                eq(washJobs.carWashId, carWashId),
                gte(washJobs.startedAt, chartStart),
                lte(washJobs.startedAt, end),
                ne(washJobs.status, "VOIDED")
              )
            )
        : Promise.resolve(null),
    ])

  const creditPolicy =
    (carWash?.creditWashPolicy as CreditWashPolicy | undefined) ??
    "EXCLUDE_UNTIL_PAID"
  const { totals, categories, services } = computeReportTotals(
    jobs,
    assignments,
    periodExpenses,
    creditPolicy
  )
  const dailyCars = computeDailyCarsSeries(trendJobs ?? jobs, chartFrom, to)
  const hourlyCars = isSingleDay ? computeHourlyCarsSeries(jobs) : []

  const workerBreakdown = isSingleDay
    ? computeWorkerDayBreakdown(
        staff,
        jobs,
        assignments,
        periodExpenses.filter((expense) => expense.type === "ADVANCE"),
        creditPolicy
      )
    : []

  const jobsByDate = new Map<string, typeof jobs>()
  const jobDateById = new Map<string, string>()
  const pendingDatesSet = new Set<string>()
  for (const job of jobs) {
    const jobDate = toKigaliDate(job.startedAt)
    jobDateById.set(job.id, jobDate)
    pendingDatesSet.add(jobDate)
    let list = jobsByDate.get(jobDate)
    if (!list) {
      list = []
      jobsByDate.set(jobDate, list)
    }
    list.push(job)
  }

  const assignmentsByDate = new Map<string, typeof assignments>()
  for (const assignment of assignments) {
    const jobDate = jobDateById.get(assignment.washJobId)
    if (!jobDate) continue
    let list = assignmentsByDate.get(jobDate)
    if (!list) {
      list = []
      assignmentsByDate.set(jobDate, list)
    }
    list.push(assignment)
  }

  const advancesByDate = new Map<string, typeof periodExpenses>()
  for (const expense of periodExpenses) {
    if (expense.type !== "ADVANCE") continue
    pendingDatesSet.add(expense.occurredOn)
    let list = advancesByDate.get(expense.occurredOn)
    if (!list) {
      list = []
      advancesByDate.set(expense.occurredOn, list)
    }
    list.push(expense)
  }

  const pendingSettlements: ReportPendingWorker[] = []
  const sortedPendingDates = [...pendingDatesSet].sort((a, b) =>
    b.localeCompare(a)
  )
  for (const pendingDate of sortedPendingDates) {
    const breakdown = computeWorkerDayBreakdown(
      staff,
      jobsByDate.get(pendingDate) ?? [],
      assignmentsByDate.get(pendingDate) ?? [],
      advancesByDate.get(pendingDate) ?? [],
      creditPolicy
    )
    const dayPending = breakdown
      .filter((row) => row.remittanceOwed > 0 || row.net < 0)
      .map((row) => ({
        workerId: row.worker.id,
        workerName: row.worker.name,
        date: pendingDate,
        cars: row.cars,
        remittanceOwed: row.remittanceOwed,
        advances: row.advances,
        counterPayDue: row.counterPayDue,
        net: row.net,
      }))
      .sort((a, b) => a.workerName.localeCompare(b.workerName))
    pendingSettlements.push(...dayPending)
  }

  const outstandingCredit = jobs
    .filter(
      (job) =>
        job.status !== "VOIDED" &&
        job.paymentStatus === "CREDIT" &&
        !isWashRemitted(job)
    )
    .map((job) => ({
      id: job.id,
      plate: job.plate,
      chargedAmount: job.chargedAmount,
      ownerExpectedCut: job.ownerExpectedCut,
      customerName: job.customerName ?? "",
      customerPhone: job.customerPhone ?? "",
      notes: job.notes ?? "",
      startedAt: job.startedAt,
    }))
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())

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
    dailyCars,
    hourlyCars,
    workerBreakdown,
    pendingSettlements,
    outstandingCredit,
  }
}
