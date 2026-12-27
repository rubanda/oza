import { isWashRemitted } from "@/lib/wash"

export type ReportSettlementMode = "OWNER_CUT" | "PAY_AT_COUNTER"
export type ReportPaymentStatus =
  "UNPAID" | "CASH" | "MOMO" | "AIRTEL_MONEY" | "CREDIT" | "REMITTED"
export type ReportWashStatus = "IN_PROGRESS" | "DONE" | "VOIDED"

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
}

export type ReportTotals = {
  cars: number
  cash: number
  mobileMoney: number
  creditCollected: number
  remittedCollected: number
  pendingRemittances: number
  unpaidCounter: number
  expenses: number
  gross: number
  workerEarnings: number
  ownerCut: number
  ownerCollected: number
  netOwnerProfit: number
}

export type ReportCategoryTotal = {
  name: string
  cars: number
  charged: number
}

const COUNTER_COLLECTED = new Set(["CASH", "MOMO", "AIRTEL_MONEY"])

export function isCounterPaymentCollected(paymentStatus: string) {
  return COUNTER_COLLECTED.has(paymentStatus)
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
  if (job.status === "VOIDED") return false

  if (job.settlementMode === "PAY_AT_COUNTER") {
    return isCounterPaymentCollected(job.paymentStatus)
  }

  return isWashRemitted(job)
}

export function jobOwnerCollected(job: ReportJobInput, workerShares: number) {
  return isOwnerCutCollected(job) ? jobOwnerCut(job, workerShares) : 0
}

export function collectedOwnerBucket(
  job: ReportJobInput
): "cash" | "mobileMoney" | "creditCollected" | "remittedCollected" | null {
  if (!isOwnerCutCollected(job)) return null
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
  expenses: ReportExpenseInput[]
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

    if (job.settlementMode === "OWNER_CUT" && !isWashRemitted(job)) {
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

  const expenseTotal = expenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  )

  return {
    totals: {
      cars: activeJobs.length,
      cash,
      mobileMoney,
      creditCollected,
      remittedCollected,
      pendingRemittances,
      unpaidCounter,
      expenses: expenseTotal,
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
        totals.unpaidCounter &&
    totals.ownerCollected ===
      totals.cash +
        totals.mobileMoney +
        totals.creditCollected +
        totals.remittedCollected &&
    totals.netOwnerProfit === totals.ownerCollected - totals.expenses
  )
}
