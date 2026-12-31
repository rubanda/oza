import { addKigaliDays, kigaliWeekdayIndex } from "@/lib/dates"
import { isWashRemitted } from "@/lib/wash"

export const SETTLEMENT_PERIODS = ["DAILY", "WEEKLY", "MONTHLY"] as const
export type SettlementPeriod = (typeof SETTLEMENT_PERIODS)[number]

export const CREDIT_WASH_POLICIES = [
  "EXCLUDE_UNTIL_PAID",
  "WORKER_RESPONSIBLE",
] as const
export type CreditWashPolicy = (typeof CREDIT_WASH_POLICIES)[number]

export type SettlementPaymentStatus =
  | "UNPAID"
  | "CASH"
  | "MOMO"
  | "AIRTEL_MONEY"
  | "CREDIT"
  | "REMITTED"

const CUSTOMER_COLLECTED = new Set(["CASH", "MOMO", "AIRTEL_MONEY"])

export function isCustomerPaymentCollected(paymentStatus: string) {
  return CUSTOMER_COLLECTED.has(paymentStatus)
}

export function isCustomerUnpaidOrCredit(paymentStatus: string) {
  return paymentStatus === "UNPAID" || paymentStatus === "CREDIT"
}

/**
 * Whether an OWNER_CUT wash should be included in what the worker owes now.
 * Collected customer payments always count once remitted is false.
 * CREDIT/UNPAID depend on the car wash credit policy.
 */
export function ownerCutCountsTowardRemittance(
  job: {
    settlementMode: string
    paymentStatus: string
    remittedAt?: Date | string | null
  },
  creditPolicy: CreditWashPolicy
) {
  if (job.settlementMode !== "OWNER_CUT") return false
  if (isWashRemitted(job)) return false
  if (isCustomerPaymentCollected(job.paymentStatus)) return true
  if (job.paymentStatus === "REMITTED") return false
  if (!isCustomerUnpaidOrCredit(job.paymentStatus)) return true
  return creditPolicy === "WORKER_RESPONSIBLE"
}

/**
 * Owner has actually received their cut:
 * - PAY_AT_COUNTER: customer paid at counter
 * - OWNER_CUT: worker remitted (including WORKER_RESPONSIBLE credit remittances)
 */
export function isOwnerCutCollected(job: {
  settlementMode: string
  status: string
  paymentStatus: string
  remittedAt?: Date | string | null
}) {
  if (job.status === "VOIDED") return false

  if (job.settlementMode === "PAY_AT_COUNTER") {
    return isCustomerPaymentCollected(job.paymentStatus)
  }

  return isWashRemitted(job)
}

/**
 * OWNER_CUT wash whose cut is deferred because customer has not paid and the
 * washer is not responsible for credit.
 */
export function isDeferredCreditOwnerCut(
  job: {
    settlementMode: string
    status: string
    paymentStatus: string
    remittedAt?: Date | string | null
  },
  creditPolicy: CreditWashPolicy
) {
  if (job.status === "VOIDED") return false
  if (job.settlementMode !== "OWNER_CUT") return false
  if (isWashRemitted(job)) return false
  if (!isCustomerUnpaidOrCredit(job.paymentStatus)) return false
  return creditPolicy === "EXCLUDE_UNTIL_PAID"
}

export function resolveWorkerSettlementPeriod(
  carWashPeriod: SettlementPeriod,
  workerPeriod: SettlementPeriod | null | undefined
): SettlementPeriod {
  return workerPeriod ?? carWashPeriod
}

export function settlementPeriodBounds(
  period: SettlementPeriod,
  date: string
): { from: string; to: string } {
  if (period === "DAILY") {
    return { from: date, to: date }
  }

  if (period === "WEEKLY") {
    const weekday = kigaliWeekdayIndex(date) // Mon=0 … Sun=6
    const from = addKigaliDays(date, -weekday)
    const to = addKigaliDays(from, 6)
    return { from, to }
  }

  const [year, month] = date.split("-")
  const from = `${year}-${month}-01`
  const nextMonth =
    Number(month) === 12
      ? `${String(Number(year) + 1).padStart(4, "0")}-01-01`
      : `${year}-${String(Number(month) + 1).padStart(2, "0")}-01`
  const to = addKigaliDays(nextMonth, -1)
  return { from, to }
}

export type SettlementJobInput = {
  id: string
  chargedAmount: number
  settlementMode: "OWNER_CUT" | "PAY_AT_COUNTER" | string
  paymentStatus: SettlementPaymentStatus | string
  remittedAt?: Date | string | null
  status?: string
}

export type SettlementAssignmentInput = {
  washJobId: string
  workerId: string
  shareAmount: number
  settlementStatus: "PENDING" | "PAID" | "DEDUCTED" | string
}

export type SettlementAdvanceInput = {
  workerId: string | null
  amount: number
  settledAt?: Date | string | null
}

export type WorkerSettlementBreakdown = {
  workerId: string
  cars: number
  earned: number
  remittanceOwed: number
  deferredCreditCut: number
  advances: number
  counterPayDue: number
  net: number
  pendingAssignments: number
  settleableOwnerCutJobIds: string[]
  settleableCounterJobIds: string[]
}

/**
 * Pure settlement math for one worker over a set of jobs (day or period).
 * Shared by workers board, settle confirmation, and tests.
 */
export function computeWorkerSettlementBreakdown(
  workerId: string,
  jobs: SettlementJobInput[],
  assignments: SettlementAssignmentInput[],
  advances: SettlementAdvanceInput[],
  creditPolicy: CreditWashPolicy
): WorkerSettlementBreakdown {
  const jobsById = new Map(jobs.map((job) => [job.id, job]))
  const jobShareTotals = new Map<string, { shareSum: number; teamSize: number }>()
  const workerAssignments = assignments.filter(
    (assignment) => assignment.workerId === workerId
  )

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
  }

  const ownerCutPerWorkerByJobId = new Map<string, number>()
  for (const job of jobs) {
    if (job.settlementMode !== "OWNER_CUT") continue
    if (job.status === "VOIDED") continue
    const agg = jobShareTotals.get(job.id)
    if (!agg) continue
    const ownerCut = job.chargedAmount - agg.shareSum
    ownerCutPerWorkerByJobId.set(
      job.id,
      Math.round(ownerCut / Math.max(agg.teamSize, 1))
    )
  }

  let cars = 0
  let earned = 0
  let remittanceOwed = 0
  let deferredCreditCut = 0
  let counterPayDue = 0
  let pendingAssignments = 0
  const settleableOwnerCutJobIds: string[] = []
  const settleableCounterJobIds: string[] = []

  for (const assignment of workerAssignments) {
    earned += assignment.shareAmount
    if (assignment.settlementStatus === "PENDING") {
      pendingAssignments += 1
    }

    const job = jobsById.get(assignment.washJobId)
    if (!job || job.status === "VOIDED") continue
    cars += 1

    if (job.settlementMode === "OWNER_CUT") {
      const cut = ownerCutPerWorkerByJobId.get(job.id) ?? 0
      if (
        isDeferredCreditOwnerCut(
          { ...job, status: job.status ?? "DONE" },
          creditPolicy
        )
      ) {
        if (assignment.settlementStatus !== "DEDUCTED") {
          deferredCreditCut += cut
        }
      } else if (
        ownerCutCountsTowardRemittance(job, creditPolicy) &&
        assignment.settlementStatus !== "DEDUCTED"
      ) {
        remittanceOwed += cut
        settleableOwnerCutJobIds.push(job.id)
      }
    } else if (
      job.settlementMode === "PAY_AT_COUNTER" &&
      assignment.settlementStatus === "PENDING"
    ) {
      counterPayDue += assignment.shareAmount
      settleableCounterJobIds.push(job.id)
    }
  }

  const advanceTotal = advances
    .filter((expense) => expense.workerId === workerId && !expense.settledAt)
    .reduce((sum, expense) => sum + expense.amount, 0)

  const net = counterPayDue - remittanceOwed - advanceTotal

  return {
    workerId,
    cars,
    earned,
    remittanceOwed,
    deferredCreditCut,
    advances: advanceTotal,
    counterPayDue,
    net,
    pendingAssignments,
    settleableOwnerCutJobIds: [...new Set(settleableOwnerCutJobIds)],
    settleableCounterJobIds: [...new Set(settleableCounterJobIds)],
  }
}

export function formatSettlementConfirmation(input: {
  workerName: string
  periodLabel: string
  remittanceOwed: number
  advances: number
  counterPayDue: number
  deferredCreditCut: number
  net: number
  formatMoney: (amount: number) => string
}) {
  const lines = [
    `Settle ${input.workerName}`,
    input.periodLabel,
    "",
    `Owner cut to remit: ${input.formatMoney(input.remittanceOwed)}`,
    `Advances to recover: ${input.formatMoney(input.advances)}`,
  ]
  if (input.counterPayDue > 0) {
    lines.push(`Pay worker: ${input.formatMoney(input.counterPayDue)}`)
  }
  if (input.deferredCreditCut > 0) {
    lines.push(
      `Credit washes excluded: ${input.formatMoney(input.deferredCreditCut)} (settle after customer pays)`
    )
  }
  lines.push("")
  if (input.net < 0) {
    lines.push(`Collect from worker: ${input.formatMoney(Math.abs(input.net))}`)
  } else if (input.net > 0) {
    lines.push(`Pay worker: ${input.formatMoney(input.net)}`)
  } else {
    lines.push("Net: even")
  }
  return lines.join("\n")
}
