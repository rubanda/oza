const KIGALI = "Africa/Kigali"

export function kigaliToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: KIGALI,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

export function kigaliDayRange(date = kigaliToday()) {
  const start = new Date(`${date}T00:00:00+02:00`)
  const end = new Date(`${date}T23:59:59.999+02:00`)
  return { start, end, date }
}

export function formatKigaliDate(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: KIGALI,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value)
}

export function formatKigaliTime(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: KIGALI,
    hour: "2-digit",
    minute: "2-digit",
  }).format(value)
}

export function elapsedLabel(startedAt: Date | string, now = Date.now()) {
  const start =
    typeof startedAt === "string" ? new Date(startedAt).getTime() : startedAt.getTime()
  const minutes = Math.max(0, Math.floor((now - start) / 60000))
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${hours}h ${rest}m`
}
