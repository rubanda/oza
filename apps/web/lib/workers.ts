export type WorkerDayStatus =
  | "collect"
  | "pay"
  | "unsettled"
  | "idle"
  | "settled"

export type WorkerUnsettledDay = {
  date: string
  to?: string
  cars: number
  earned: number
  remittanceOwed: number
  deferredCreditCut?: number
  advances: number
  counterPayDue: number
  net: number
}

/** Unsettled periods relative to the selected workers board date. */
export function partitionUnsettledDays(
  days: WorkerUnsettledDay[],
  selectedDate: string
) {
  const earlier: WorkerUnsettledDay[] = []
  const later: WorkerUnsettledDay[] = []
  for (const day of days) {
    if (day.date < selectedDate) earlier.push(day)
    else if (day.date > selectedDate) later.push(day)
  }
  return { earlier, later }
}

export function unsettledRelativeLabel(
  day: Pick<WorkerUnsettledDay, "date">,
  selectedDate: string
) {
  if (day.date < selectedDate) return "earlier"
  if (day.date > selectedDate) return "later"
  return "other"
}

export function workerHasUnsettledBalance(row: {
  remittanceOwed?: number
  counterPayDue?: number
  advances: number
  net: number
  deferredCreditCut?: number
}) {
  return (
    row.net !== 0 ||
    (row.remittanceOwed ?? 0) > 0 ||
    (row.counterPayDue ?? 0) > 0 ||
    row.advances > 0
  )
}

export function workerDayStatus(row: {
  cars: number
  earned: number
  remittanceOwed?: number
  counterPayDue?: number
  advances: number
  net: number
}): WorkerDayStatus {
  if (row.net < 0) return "collect"
  if (row.net > 0) return "pay"
  if (workerHasUnsettledBalance(row)) return "unsettled"
  if (row.cars === 0 && row.earned === 0 && row.advances === 0) return "idle"
  return "settled"
}

export function workerDayStatusLabel(row: {
  cars: number
  earned: number
  remittanceOwed?: number
  counterPayDue?: number
  advances: number
  net: number
}) {
  const status = workerDayStatus(row)
  if (status === "idle") return "No washes"
  if (status === "settled") return "Settled"
  if (status === "unsettled") return "Not settled"
  return null
}
