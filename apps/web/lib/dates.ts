const KIGALI = "Africa/Kigali"
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const kigaliIsoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: KIGALI,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

const kigaliDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: KIGALI,
  day: "2-digit",
  month: "short",
  year: "numeric",
})

const kigaliWeekdayDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: KIGALI,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
})

const kigaliTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: KIGALI,
  hour: "2-digit",
  minute: "2-digit",
})

const kigaliHourFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: KIGALI,
  hour: "2-digit",
  hourCycle: "h23",
})

const kigaliShortWeekdayFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: KIGALI,
  weekday: "short",
})

const kigaliMonthDayFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: KIGALI,
  day: "numeric",
  month: "short",
})

export const REPORT_RANGES = ["today", "1w", "1m", "3m", "custom"] as const
export type ReportRange = (typeof REPORT_RANGES)[number]

export function lastKigaliDays(days: number, today = kigaliToday()) {
  return {
    from: addKigaliDays(today, -(days - 1)),
    to: today,
  }
}

export function customRangeBounds(
  currentRange: ReportRange,
  currentFrom: string,
  currentTo: string,
  today = kigaliToday()
) {
  if (currentRange === "custom") {
    return { from: currentFrom, to: currentTo }
  }
  return lastKigaliDays(7, today)
}

export type ReportRangeParams = {
  range?: string | string[]
  date?: string | string[]
  from?: string | string[]
  to?: string | string[]
}

export function kigaliToday() {
  return kigaliIsoDateFormatter.format(new Date())
}

export function kigaliDayRange(date = kigaliToday()) {
  const start = new Date(`${date}T00:00:00+02:00`)
  const end = new Date(`${date}T23:59:59.999+02:00`)
  return { start, end, date }
}

export function kigaliPeriodRange(from: string, to: string) {
  return {
    start: kigaliDayRange(from).start,
    end: kigaliDayRange(to).end,
    from,
    to,
  }
}

function kigaliDateParts(date: string) {
  const [yearText, monthText, dayText] = date.split("-")
  return {
    year: Number(yearText),
    month: Number(monthText),
    day: Number(dayText),
  }
}

export function isKigaliDate(value: string | undefined | null): value is string {
  if (!value || !ISO_DATE.test(value)) return false
  const { year, month, day } = kigaliDateParts(value)
  const utc = new Date(Date.UTC(year, month - 1, day))
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  )
}

export function isReportDateInput(
  value: string | undefined | null,
  today = kigaliToday()
): value is string {
  if (!isKigaliDate(value)) return false
  const year = Number(value.slice(0, 4))
  if (year < 2000) return false
  return value <= today
}

export function addKigaliDays(date: string, days: number) {
  const { year, month, day } = kigaliDateParts(date)
  const utc = new Date(Date.UTC(year, month - 1, day + days))
  const nextYear = String(utc.getUTCFullYear()).padStart(4, "0")
  const nextMonth = String(utc.getUTCMonth() + 1).padStart(2, "0")
  const nextDay = String(utc.getUTCDate()).padStart(2, "0")
  return `${nextYear}-${nextMonth}-${nextDay}`
}

export function firstSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function clampToToday(date: string, today: string) {
  return date > today ? today : date
}

export function resolveReportRange(params: ReportRangeParams) {
  const today = kigaliToday()
  const range = firstSearchParam(params.range)
  const date = firstSearchParam(params.date)
  const fromParam = firstSearchParam(params.from)
  const toParam = firstSearchParam(params.to)

  if (range === "1w") {
    const period = lastKigaliDays(7, today)
    return {
      range: "1w" as const,
      from: period.from,
      to: period.to,
    }
  }

  if (range === "1m") {
    const period = lastKigaliDays(30, today)
    return {
      range: "1m" as const,
      from: period.from,
      to: period.to,
    }
  }

  if (range === "3m") {
    const period = lastKigaliDays(90, today)
    return {
      range: "3m" as const,
      from: period.from,
      to: period.to,
    }
  }

  if (range === "custom") {
    if (!isKigaliDate(fromParam) || !isKigaliDate(toParam)) {
      const period = lastKigaliDays(7, today)
      return { range: "custom" as const, from: period.from, to: period.to }
    }

    let from = fromParam
    let to = toParam
    if (from > to) {
      ;[from, to] = [to, from]
    }

    to = clampToToday(to, today)
    from = clampToToday(from, today)

    return { range: "custom" as const, from, to }
  }

  const selected = isKigaliDate(date) ? clampToToday(date, today) : today
  return { range: "today" as const, from: selected, to: selected }
}

export function formatKigaliDate(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date
  return kigaliDateFormatter.format(value)
}

export function formatKigaliWeekdayDate(date: string) {
  return kigaliWeekdayDateFormatter.format(new Date(`${date}T12:00:00+02:00`))
}

export function formatKigaliPeriod(from: string, to: string) {
  const startLabel = formatKigaliDate(`${from}T12:00:00+02:00`)
  if (from === to) return startLabel
  return `${startLabel} – ${formatKigaliDate(`${to}T12:00:00+02:00`)}`
}

export function formatKigaliTime(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date
  return kigaliTimeFormatter.format(value)
}

export function toKigaliDate(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date
  return kigaliIsoDateFormatter.format(value)
}

export function toKigaliHour(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date
  const hour = Number(kigaliHourFormatter.format(value))
  return hour % 24
}

export function kigaliDateRangeList(from: string, to: string) {
  if (from > to) return []
  const dates: string[] = []
  let current = from
  while (current <= to) {
    dates.push(current)
    current = addKigaliDays(current, 1)
  }
  return dates
}

export function kigaliWeekdayIndex(date: string) {
  const { year, month, day } = kigaliDateParts(date)
  const utc = new Date(Date.UTC(year, month - 1, day))
  return (utc.getUTCDay() + 6) % 7
}

export function formatKigaliShortWeekday(date: string) {
  return kigaliShortWeekdayFormatter.format(new Date(`${date}T12:00:00+02:00`))
}

export function formatKigaliMonthDay(date: string) {
  return kigaliMonthDayFormatter.format(new Date(`${date}T12:00:00+02:00`))
}

export function elapsedLabel(
  startedAt: Date | string,
  nowOrCompletedAt: Date | string | number = Date.now()
) {
  const start =
    typeof startedAt === "string" ? new Date(startedAt).getTime() : startedAt.getTime()
  const end =
    typeof nowOrCompletedAt === "number"
      ? nowOrCompletedAt
      : typeof nowOrCompletedAt === "string"
        ? new Date(nowOrCompletedAt).getTime()
        : nowOrCompletedAt.getTime()
  const minutes = Math.max(0, Math.floor((end - start) / 60000))
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${hours}h ${rest}m`
}

export function formatKigaliDateTime(value: Date | string) {
  return `${formatKigaliDate(value)} · ${formatKigaliTime(value)}`
}
