import {
  kigaliDateRangeList,
  kigaliWeekdayIndex,
  toKigaliDate,
  toKigaliHour,
} from "@/lib/dates"
import { formatRwf } from "@/lib/money"
import {
  isCustomerPaymentCollected,
  isDeferredCreditOwnerCut,
  isOwnerCutCollected as settlementIsOwnerCutCollected,
  type CreditWashPolicy,
} from "@/lib/settlement"
import { isWashRemitted } from "@/lib/wash"

export type ReportSettlementMode = "OWNER_CUT" | "PAY_AT_COUNTER"
export type ReportPaymentStatus =
  "UNPAID" | "CASH" | "MOMO" | "AIRTEL_MONEY" | "CREDIT" | "REMITTED"
export type ReportWashStatus = "IN_PROGRESS" | "DONE" | "VOIDED"
export type ReportCreditWashPolicy = CreditWashPolicy

export type ReportJobInput = {
  id: string
  chargedAmount: number
  ownerExpectedCut: number
  settlementMode: ReportSettlementMode
  status: ReportWashStatus | string
  paymentStatus: ReportPaymentStatus | string
  remittedAt?: Date | string | null
  categoryName: string
  serviceType?: string
  simonize?: boolean
  simonizePrice?: number
}

export type ReportServiceSummary = {
  wash: { cars: number; charged: number }
  cleaning: { cars: number; charged: number }
  simonize: { cars: number; revenue: number }
}

export type ReportAssignmentInput = {
  washJobId: string
  shareAmount: number
}

export type ReportExpenseInput = {
  amount: number
  /** When omitted, treated as an operating expense (not an advance). */
  type?: string
  settledAt?: Date | string | null
}

export type ReportTotals = {
  cars: number
  cash: number
  mobileMoney: number
  creditCollected: number
  remittedCollected: number
  pendingRemittances: number
  unpaidCounter: number
  deferredCredit: number
  /** Operating expenses only — advances are excluded (recovered via worker settlement). */
  expenses: number
  /** Cash advances given in the period (tracked in worker balance, not P&L). */
  advances: number
  /** Unsettled advances still owed back by workers. */
  advancesOutstanding: number
  gross: number
  workerEarnings: number
  ownerCut: number
  ownerCollected: number
  netOwnerProfit: number
}

export function isAdvanceExpense(expense: ReportExpenseInput) {
  return expense.type === "ADVANCE"
}

/**
 * Split expenses so advances are not double-counted against owner profit.
 * Advances are loans recovered at settlement; operating costs reduce net.
 */
export function splitReportExpenses(expenses: ReportExpenseInput[]) {
  let operating = 0
  let advances = 0
  let advancesOutstanding = 0

  for (const expense of expenses) {
    if (isAdvanceExpense(expense)) {
      advances += expense.amount
      if (!expense.settledAt) advancesOutstanding += expense.amount
    } else {
      operating += expense.amount
    }
  }

  return { operating, advances, advancesOutstanding }
}

export type ReportCategoryTotal = {
  name: string
  cars: number
  charged: number
}

export type ReportChartJobInput = {
  startedAt: Date | string
  chargedAmount: number
  status?: ReportWashStatus | string
}

export type ReportDailyPoint = {
  date: string
  cars: number
  gross: number
}

export type ReportHourlyPoint = {
  hour: number
  cars: number
  gross: number
}

export type ReportWeekdayPoint = {
  weekday: number
  label: string
  cars: number
  days: number
  averageCars: number
  gross: number
}

export type ReportPendingWorker = {
  workerId: string
  workerName: string
  date: string
  cars: number
  remittanceOwed: number
  advances: number
  counterPayDue: number
  net: number
}

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const

export function isCounterPaymentCollected(paymentStatus: string) {
  return isCustomerPaymentCollected(paymentStatus)
}

export function workerShareTotal(
  jobId: string,
  assignments: ReportAssignmentInput[]
) {
  return assignments
    .filter((assignment) => assignment.washJobId === jobId)
    .reduce((sum, assignment) => sum + assignment.shareAmount, 0)
}

export function reconciledOwnerCut(
  chargedAmount: number,
  workerShares: number
) {
  return chargedAmount - workerShares
}

export function jobOwnerCut(job: ReportJobInput, workerShares: number) {
  return reconciledOwnerCut(job.chargedAmount, workerShares)
}

export function isOwnerCutCollected(job: ReportJobInput) {
  return settlementIsOwnerCutCollected(job)
}

export function jobOwnerCollected(job: ReportJobInput, workerShares: number) {
  return isOwnerCutCollected(job) ? jobOwnerCut(job, workerShares) : 0
}

export function collectedOwnerBucket(
  job: ReportJobInput
): "cash" | "mobileMoney" | "creditCollected" | "remittedCollected" | null {
  if (!isOwnerCutCollected(job)) return null
  // Remitted owner-cut money came from the washer, even if the customer is still
  // on credit/unpaid — never bucket that as customer credit collected.
  if (
    job.settlementMode === "OWNER_CUT" &&
    (job.paymentStatus === "CREDIT" ||
      job.paymentStatus === "UNPAID" ||
      job.paymentStatus === "REMITTED")
  ) {
    return "remittedCollected"
  }
  if (job.paymentStatus === "CASH") return "cash"
  if (job.paymentStatus === "MOMO" || job.paymentStatus === "AIRTEL_MONEY") {
    return "mobileMoney"
  }
  if (job.paymentStatus === "CREDIT") return "creditCollected"
  return "remittedCollected"
}

export function computeReportTotals(
  jobs: ReportJobInput[],
  assignments: ReportAssignmentInput[],
  expenses: ReportExpenseInput[],
  creditPolicy: ReportCreditWashPolicy = "EXCLUDE_UNTIL_PAID"
): {
  totals: ReportTotals
  categories: ReportCategoryTotal[]
  services: ReportServiceSummary
} {
  const activeJobs = jobs.filter((job) => job.status !== "VOIDED")
  const activeIds = new Set(activeJobs.map((job) => job.id))
  const sharesByJobId = new Map<string, number>()
  let workerEarnings = 0

  for (const assignment of assignments) {
    if (!activeIds.has(assignment.washJobId)) continue
    workerEarnings += assignment.shareAmount
    sharesByJobId.set(
      assignment.washJobId,
      (sharesByJobId.get(assignment.washJobId) ?? 0) + assignment.shareAmount
    )
  }

  let cash = 0
  let mobileMoney = 0
  let creditCollected = 0
  let remittedCollected = 0
  let pendingRemittances = 0
  let unpaidCounter = 0
  let deferredCredit = 0
  let ownerCut = 0
  let ownerCollected = 0
  let gross = 0
  const categoryMap = new Map<string, ReportCategoryTotal>()
  const services: ReportServiceSummary = {
    wash: { cars: 0, charged: 0 },
    cleaning: { cars: 0, charged: 0 },
    simonize: { cars: 0, revenue: 0 },
  }

  for (const job of activeJobs) {
    const shares = sharesByJobId.get(job.id) ?? 0
    const cut = jobOwnerCut(job, shares)
    const collected = jobOwnerCollected(job, shares)
    ownerCut += cut
    ownerCollected += collected
    gross += job.chargedAmount

    const bucket = collectedOwnerBucket(job)
    if (bucket === "cash") cash += collected
    if (bucket === "mobileMoney") mobileMoney += collected
    if (bucket === "creditCollected") creditCollected += collected
    if (bucket === "remittedCollected") remittedCollected += collected

    if (isDeferredCreditOwnerCut(job, creditPolicy)) {
      deferredCredit += cut
    } else if (job.settlementMode === "OWNER_CUT" && !isWashRemitted(job)) {
      pendingRemittances += cut
    }

    if (
      job.settlementMode === "PAY_AT_COUNTER" &&
      !isCounterPaymentCollected(job.paymentStatus)
    ) {
      unpaidCounter += cut
    }

    const current = categoryMap.get(job.categoryName) ?? {
      name: job.categoryName,
      cars: 0,
      charged: 0,
    }
    current.cars += 1
    current.charged += job.chargedAmount
    categoryMap.set(job.categoryName, current)

    if (job.serviceType === "CLEANING") {
      services.cleaning.cars += 1
      services.cleaning.charged += job.chargedAmount
    } else {
      services.wash.cars += 1
      services.wash.charged += job.chargedAmount
    }

    if (job.simonize) {
      services.simonize.cars += 1
      services.simonize.revenue += job.simonizePrice ?? 0
    }
  }

  const {
    operating: expenseTotal,
    advances,
    advancesOutstanding,
  } = splitReportExpenses(expenses)

  return {
    totals: {
      cars: activeJobs.length,
      cash,
      mobileMoney,
      creditCollected,
      remittedCollected,
      pendingRemittances,
      unpaidCounter,
      deferredCredit,
      expenses: expenseTotal,
      advances,
      advancesOutstanding,
      gross,
      workerEarnings,
      ownerCut,
      ownerCollected,
      netOwnerProfit: ownerCollected - expenseTotal,
    },
    categories: [...categoryMap.values()].sort((a, b) => b.cars - a.cars),
    services,
  }
}

export function reportTotalsReconcile(totals: ReportTotals) {
  return (
    totals.gross === totals.workerEarnings + totals.ownerCut &&
    totals.ownerCut ===
      totals.ownerCollected +
        totals.pendingRemittances +
        totals.unpaidCounter +
        totals.deferredCredit &&
    totals.ownerCollected ===
      totals.cash +
        totals.mobileMoney +
        totals.creditCollected +
        totals.remittedCollected &&
    totals.netOwnerProfit === totals.ownerCollected - totals.expenses &&
    totals.advancesOutstanding <= totals.advances
  )
}

export function computeDailyCarsSeries(
  jobs: ReportChartJobInput[],
  from: string,
  to: string
): ReportDailyPoint[] {
  const dates = kigaliDateRangeList(from, to)
  const map = new Map<string, ReportDailyPoint>(
    dates.map((date) => [date, { date, cars: 0, gross: 0 }])
  )

  for (const job of jobs) {
    if (job.status === "VOIDED") continue
    const date = toKigaliDate(job.startedAt)
    const bucket = map.get(date)
    if (!bucket) continue
    bucket.cars += 1
    bucket.gross += job.chargedAmount
  }

  return dates.map((date) => map.get(date)!)
}

export function computeHourlyCarsSeries(
  jobs: ReportChartJobInput[]
): ReportHourlyPoint[] {
  const carsByHour = new Array<number>(24).fill(0)
  const grossByHour = new Array<number>(24).fill(0)
  let minHour = 7
  let maxHour = 19

  for (const job of jobs) {
    if (job.status === "VOIDED") continue
    const hour = toKigaliHour(job.startedAt)
    carsByHour[hour] = (carsByHour[hour] ?? 0) + 1
    grossByHour[hour] = (grossByHour[hour] ?? 0) + job.chargedAmount
    if (hour < minHour) minHour = hour
    if (hour > maxHour) maxHour = hour
  }

  const points: ReportHourlyPoint[] = []
  for (let hour = minHour; hour <= maxHour; hour += 1) {
    points.push({
      hour,
      cars: carsByHour[hour] ?? 0,
      gross: grossByHour[hour] ?? 0,
    })
  }
  return points
}

export function computeWeekdayCarsSeries(
  dailySeries: ReportDailyPoint[]
): ReportWeekdayPoint[] {
  const buckets: ReportWeekdayPoint[] = WEEKDAY_LABELS.map(
    (label, weekday) => ({
      weekday,
      label,
      cars: 0,
      days: 0,
      averageCars: 0,
      gross: 0,
    })
  )

  for (const point of dailySeries) {
    const bucket = buckets[kigaliWeekdayIndex(point.date)]
    if (!bucket) continue
    bucket.cars += point.cars
    bucket.gross += point.gross
    bucket.days += 1
  }

  for (const bucket of buckets) {
    bucket.averageCars =
      bucket.days > 0 ? Math.round((bucket.cars / bucket.days) * 10) / 10 : 0
  }

  return buckets
}

export type ReportSummaryInput = {
  carWashName: string
  periodLabel: string
  isOwner: boolean
  totals: Pick<
    ReportTotals,
    "cars" | "gross" | "ownerCollected" | "expenses" | "netOwnerProfit"
  >
}

export function formatReportSummary(input: ReportSummaryInput): string {
  const rows: [string, string][] = input.isOwner
    ? [
        ["Cars", String(input.totals.cars)],
        ["Owner's cut collected", formatRwf(input.totals.ownerCollected)],
        ["Operating expense", formatRwf(input.totals.expenses)],
        ["Net", formatRwf(input.totals.netOwnerProfit)],
      ]
    : [
        ["Cars", String(input.totals.cars)],
        ["Gross", formatRwf(input.totals.gross)],
        ["Operating expense", formatRwf(input.totals.expenses)],
      ]

  const labelWidth = Math.max(
    "Metric".length,
    ...rows.map(([label]) => label.length)
  )
  const valueWidth = Math.max(
    "Value".length,
    ...rows.map(([, value]) => value.length)
  )

  const tableLines = [
    `${"Metric".padEnd(labelWidth)} | ${"Value".padStart(valueWidth)}`,
    `${"-".repeat(labelWidth)}-+-${"-".repeat(valueWidth)}`,
    ...rows.map(
      ([label, value]) =>
        `${label.padEnd(labelWidth)} | ${value.padStart(valueWidth)}`
    ),
  ]

  return [
    `*${input.carWashName}*`,
    input.periodLabel,
    "",
    "```",
    ...tableLines,
    "```",
  ].join("\n")
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
