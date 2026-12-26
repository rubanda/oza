import { DEFAULT_EQUIPMENT } from "@/lib/constants"
import { createId } from "@/lib/ids"

const PERCENT_UNITS = new Set(["%", "percent"])
const MAX_READING = 99_999

export function isPercentUnit(unit: string) {
  return PERCENT_UNITS.has(unit.trim().toLowerCase())
}

export function formatEquipmentReading(
  value: number | null,
  decimals: number,
  unit: string
) {
  if (value === null) return "No reading yet"
  const display =
    decimals === 1 ? (value / 10).toFixed(1) : String(value)
  return unit ? `${display} ${unit}` : display
}

export function readingToInputValue(value: number | null, decimals: number) {
  if (value === null) return ""
  return decimals === 1 ? (value / 10).toFixed(1) : String(value)
}

export function parseEquipmentReading(raw: string, decimals: number) {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true as const, value: null }

  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) {
    return { ok: false as const, error: "Enter a valid reading." }
  }

  if (decimals === 1) {
    const tenths = Math.round(parsed * 10)
    if (Math.abs(parsed * 10 - tenths) > 1e-6) {
      return { ok: false as const, error: "Use at most one decimal place." }
    }
    return { ok: true as const, value: tenths }
  }

  if (!Number.isInteger(parsed)) {
    return { ok: false as const, error: "Enter a whole number." }
  }

  return { ok: true as const, value: parsed }
}

export function validateEquipmentReading(input: {
  tracksReading: boolean
  readingUnit: string
  readingDecimals: number
  readingValue: number | null
}) {
  if (!input.tracksReading) {
    if (input.readingValue !== null) {
      return "This item does not track a reading."
    }
    return null
  }

  if (input.readingValue === null) return null

  if (!Number.isInteger(input.readingValue)) {
    return "Readings must be whole numbers."
  }

  if (input.readingValue < 0 || input.readingValue > MAX_READING) {
    return "Enter a reading in a realistic range."
  }

  if (isPercentUnit(input.readingUnit)) {
    if (input.readingDecimals !== 0) {
      return "Percent readings use whole numbers."
    }
    if (input.readingValue > 100) {
      return "Percent readings must be between 0 and 100."
    }
  }

  if (input.readingDecimals === 1 && input.readingValue > 300) {
    return "Enter a pressure up to 30.0."
  }

  return null
}

export function equipmentMatchesQuery(
  item: {
    name: string
    note: string
    status: "IN_SERVICE" | "OUT_OF_SERVICE"
    history?: { note: string }[]
  },
  query: string
) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true

  const statusLabel =
    item.status === "OUT_OF_SERVICE" ? "out of service" : "in service"
  const haystack = [
    item.name,
    item.note,
    statusLabel,
    item.status.toLowerCase().replaceAll("_", " "),
    ...(item.history ?? []).map((event) => event.note),
  ]
    .join(" ")
    .toLowerCase()

  return haystack.includes(needle)
}

export function defaultEquipmentRows(carWashId: string) {
  return DEFAULT_EQUIPMENT.map((item) => ({
    id: createId(),
    carWashId,
    name: item.name,
    tracksReading: item.tracksReading,
    readingUnit: item.readingUnit,
    readingDecimals: item.readingDecimals,
  }))
}
