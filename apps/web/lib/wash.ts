import { PAYMENT_LABELS } from "@/lib/constants"

export const STALE_WASH_HOURS = 3
export const STALE_WASH_MS = STALE_WASH_HOURS * 60 * 60 * 1000

export function isWashRemitted(job: {
  paymentStatus: string
  remittedAt?: Date | string | null
}) {
  return job.paymentStatus === "REMITTED" || Boolean(job.remittedAt)
}

export function washPaymentMethodLabel(
  status:
    | "UNPAID"
    | "CASH"
    | "MOMO"
    | "AIRTEL_MONEY"
    | "CREDIT"
    | "REMITTED"
) {
  if (status === "AIRTEL_MONEY") return "Airtel"
  if (status === "REMITTED") return "Remitted"
  return PAYMENT_LABELS[status]
}

export function washPaymentLine(job: {
  status: string
  paymentStatus:
    | "UNPAID"
    | "CASH"
    | "MOMO"
    | "AIRTEL_MONEY"
    | "CREDIT"
    | "REMITTED"
  remittedAt?: Date | string | null
}) {
  if (job.status === "VOIDED") return "Voided"
  if (job.paymentStatus === "UNPAID") return "Unpaid"
  if (job.paymentStatus === "CREDIT") return "Credit"

  const method = washPaymentMethodLabel(job.paymentStatus)
  if (isWashRemitted(job) && job.paymentStatus !== "REMITTED") {
    return `${method} · Remitted`
  }
  if (isWashRemitted(job)) return "Remitted"
  return method
}

export function fullWorkerNames(workers: { workerName: string }[]) {
  return workers.map((worker) => worker.workerName).join(", ") || "No worker"
}

export function washServiceSummary(job: {
  serviceType?: string | null
  simonize?: boolean | null
}) {
  const base = job.serviceType === "CLEANING" ? "Cleaning" : "Wash"
  return job.simonize ? `${base} + Simonize` : base
}

export function washStartedAtMs(startedAt: Date | string) {
  return typeof startedAt === "string"
    ? new Date(startedAt).getTime()
    : startedAt.getTime()
}

export function isStaleWash(
  job: {
    status: string
    paymentStatus: string
    startedAt: Date | string
  },
  now = Date.now()
) {
  if (job.status === "VOIDED") return false
  if (now - washStartedAtMs(job.startedAt) < STALE_WASH_MS) return false
  if (job.status === "IN_PROGRESS") return true
  return job.paymentStatus === "UNPAID" || job.paymentStatus === "CREDIT"
}

export function staleWashLabel(job: {
  status: string
  paymentStatus: string
}) {
  if (job.status === "IN_PROGRESS") return "Overdue"
  if (job.paymentStatus === "UNPAID" || job.paymentStatus === "CREDIT") {
    return "Stale unpaid"
  }
  return "Stale"
}
