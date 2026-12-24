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

export function jobOwnerCut(job: ReportJobInput, workerShares: number) {
  if (job.settlementMode === "PAY_AT_COUNTER") {
    return job.chargedAmount - workerShares
  }
  return job.ownerExpectedCut
}

export function jobOwnerCollected(job: ReportJobInput, workerShares: number) {
  if (job.status === "VOIDED") return 0

  if (job.settlementMode === "PAY_AT_COUNTER") {
    return isCounterPaymentCollected(job.paymentStatus)
      ? job.chargedAmount - workerShares
      : 0
  }

  return isWashRemitted(job) ? job.ownerExpectedCut : 0
}

export function computeReportTotals(
  jobs: ReportJobInput[],
  assignments: ReportAssignmentInput[],
  expenses: ReportExpenseInput[]
): {
  totals: ReportTotals
  categories: ReportCategoryTotal[]
} {
  const activeJobs = jobs.filter((job) => job.status !== "VOIDED")
  const activeIds = new Set(activeJobs.map((job) => job.id))
  const activeAssignments = assignments.filter((assignment) =>
    activeIds.has(assignment.washJobId)
  )

  const cash = activeJobs
    .filter((job) => job.paymentStatus === "CASH")
    .reduce((sum, job) => sum + job.chargedAmount, 0)
  const mobileMoney = activeJobs
    .filter(
      (job) =>
        job.paymentStatus === "MOMO" || job.paymentStatus === "AIRTEL_MONEY"
    )
    .reduce((sum, job) => sum + job.chargedAmount, 0)

  let pendingRemittances = 0
  let unpaidCounter = 0
  let ownerCut = 0
  let ownerCollected = 0

  for (const job of activeJobs) {
    const shares = workerShareTotal(job.id, activeAssignments)
    const cut = jobOwnerCut(job, shares)
    const collected = jobOwnerCollected(job, shares)
    ownerCut += cut
    ownerCollected += collected

    if (job.settlementMode === "OWNER_CUT" && !isWashRemitted(job)) {
      pendingRemittances += job.ownerExpectedCut
    }

    if (
      job.settlementMode === "PAY_AT_COUNTER" &&
      !isCounterPaymentCollected(job.paymentStatus)
    ) {
      unpaidCounter += cut
    }
  }

  const expenseTotal = expenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  )
  const gross = activeJobs.reduce((sum, job) => sum + job.chargedAmount, 0)
  const workerEarnings = activeAssignments.reduce(
    (sum, assignment) => sum + assignment.shareAmount,
    0
  )

  const categoryMap = new Map<string, ReportCategoryTotal>()
  for (const job of activeJobs) {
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
    totals: {
      cars: activeJobs.length,
      cash,
      mobileMoney,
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
  }
}

export function reportTotalsReconcile(totals: ReportTotals) {
  return (
    totals.ownerCut ===
      totals.ownerCollected +
        totals.pendingRemittances +
        totals.unpaidCounter &&
    totals.netOwnerProfit === totals.ownerCollected - totals.expenses
  )
}
