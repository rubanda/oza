export type WorkerDayStatus = "collect" | "pay" | "idle" | "settled"

export function workerDayStatus(row: {
  cars: number
  earned: number
  advances: number
  net: number
}): WorkerDayStatus {
  if (row.net < 0) return "collect"
  if (row.net > 0) return "pay"
  if (row.cars === 0 && row.earned === 0 && row.advances === 0) return "idle"
  return "settled"
}

export function workerDayStatusLabel(row: {
  cars: number
  earned: number
  advances: number
  net: number
}) {
  const status = workerDayStatus(row)
  if (status === "idle") return "No washes"
  if (status === "settled") return "Settled"
  return null
}
