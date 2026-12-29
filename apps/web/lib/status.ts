import {
  STATUS_BADGE_CLASSES,
  STATUS_DOT_CLASSES,
  STATUS_TEXT_CLASSES,
  statusBadgeClass,
  statusDotClass,
  statusTextClass,
  type StatusTone,
} from "@workspace/ui/lib/status"

import type { WorkerDayStatus } from "@/lib/workers"

export {
  STATUS_BADGE_CLASSES,
  STATUS_DOT_CLASSES,
  STATUS_TEXT_CLASSES,
  statusBadgeClass,
  statusDotClass,
  statusTextClass,
  type StatusTone,
}

export function washStatusTone(
  status: "IN_PROGRESS" | "DONE" | "VOIDED"
): StatusTone {
  if (status === "IN_PROGRESS") return "progress"
  if (status === "DONE") return "positive"
  return "danger"
}

export function washPaymentTone(job: {
  status: "IN_PROGRESS" | "DONE" | "VOIDED"
  paymentStatus:
    | "UNPAID"
    | "CASH"
    | "MOMO"
    | "AIRTEL_MONEY"
    | "CREDIT"
    | "REMITTED"
}): StatusTone {
  if (job.status === "VOIDED") return "danger"
  if (job.paymentStatus === "UNPAID" || job.paymentStatus === "CREDIT") {
    return "warning"
  }
  return "positive"
}

export function workerStatusTone(
  status: WorkerDayStatus,
  hasEarlierUnsettled = false
): StatusTone {
  if (
    hasEarlierUnsettled ||
    status === "collect" ||
    status === "pay" ||
    status === "unsettled"
  ) {
    return "warning"
  }
  if (status === "settled") return "positive"
  return "neutral"
}

export function equipmentStatusTone(
  status: "IN_SERVICE" | "OUT_OF_SERVICE"
): StatusTone {
  return status === "OUT_OF_SERVICE" ? "danger" : "positive"
}
