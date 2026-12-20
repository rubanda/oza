import { PAYMENT_LABELS } from "@/lib/constants"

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

export function shortWorkerNames(workers: { workerName: string }[]) {
  return (
    workers
      .map((worker) => worker.workerName.trim().split(/\s+/)[0] ?? worker.workerName)
      .join(", ") || "No worker"
  )
}

export function fullWorkerNames(workers: { workerName: string }[]) {
  return workers.map((worker) => worker.workerName).join(", ") || "No worker"
}
