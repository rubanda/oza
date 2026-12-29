import { describe, expect, it } from "vitest"

import {
  addKigaliDays,
  customRangeBounds,
  isReportDateInput,
  kigaliDateRangeList,
  kigaliToday,
  kigaliWeekdayIndex,
  lastKigaliDays,
  resolveReportRange,
  toKigaliDate,
  toKigaliHour,
} from "./dates"

describe("resolveReportRange", () => {
  it("resolves the 1W preset to the last 7 Kigali days", () => {
    const today = kigaliToday()
    const selected = resolveReportRange({ range: "1w" })

    expect(selected).toEqual({
      range: "1w",
      from: addKigaliDays(today, -6),
      to: today,
    })
  })

  it("keeps 1M and 3M as inclusive trailing windows", () => {
    const today = kigaliToday()

    expect(resolveReportRange({ range: "1m" })).toEqual({
      range: "1m",
      from: addKigaliDays(today, -29),
      to: today,
    })
    expect(resolveReportRange({ range: "3m" })).toEqual({
      range: "3m",
      from: addKigaliDays(today, -89),
      to: today,
    })
  })

  it("defaults Custom without dates to the last 7 days", () => {
    const today = kigaliToday()
    const week = lastKigaliDays(7, today)

    expect(resolveReportRange({ range: "custom" })).toEqual({
      range: "custom",
      from: week.from,
      to: week.to,
    })
  })

  it("defaults Custom from every preset to the last 7 days", () => {
    const today = kigaliToday()
    const week = lastKigaliDays(7, today)
    const month = lastKigaliDays(30, today)

    for (const range of ["today", "1w", "1m", "3m"] as const) {
      expect(customRangeBounds(range, month.from, month.to, today)).toEqual(
        week
      )
    }
  })

  it("keeps the current Custom bounds when Custom is already selected", () => {
    const today = kigaliToday()
    const from = addKigaliDays(today, -10)
    const to = addKigaliDays(today, -2)

    expect(customRangeBounds("custom", from, to, today)).toEqual({ from, to })
  })

  it("accepts only complete plausible report dates", () => {
    const today = "2026-12-28"
    expect(isReportDateInput("2026-12-20", today)).toBe(true)
    expect(isReportDateInput("0002-12-20", today)).toBe(false)
    expect(isReportDateInput("0020-12-20", today)).toBe(false)
    expect(isReportDateInput("2026-12-2", today)).toBe(false)
    expect(isReportDateInput("2026-13-01", today)).toBe(false)
    expect(isReportDateInput("2026-12-29", today)).toBe(false)
  })

  it("keeps explicit Custom bounds and swaps inverted dates", () => {
    const today = kigaliToday()
    const earlier = addKigaliDays(today, -4)

    expect(
      resolveReportRange({
        range: "custom",
        from: today,
        to: earlier,
      })
    ).toEqual({
      range: "custom",
      from: earlier,
      to: today,
    })
  })
})

describe("Kigali chart date helpers", () => {
  it("converts UTC timestamps across midnight into Africa/Kigali date and hour", () => {
    expect(toKigaliDate("2026-12-20T22:30:00Z")).toBe("2026-12-21")
    expect(toKigaliHour("2026-12-20T22:30:00Z")).toBe(0)
    expect(toKigaliDate("2026-12-20T21:59:59Z")).toBe("2026-12-20")
    expect(toKigaliHour("2026-12-20T21:59:59Z")).toBe(23)
  })

  it("builds inclusive Kigali date ranges across month boundaries and handles inverted bounds", () => {
    expect(kigaliDateRangeList("2026-12-20", "2026-12-20")).toEqual([
      "2026-12-20",
    ])
    expect(kigaliDateRangeList("2026-12-20", "2026-12-26")).toHaveLength(7)
    expect(kigaliDateRangeList("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ])
    expect(kigaliDateRangeList("2026-12-25", "2026-12-20")).toEqual([])
  })

  it("maps dates to Monday-first weekday indices (0..6)", () => {
    expect(kigaliWeekdayIndex("2026-12-21")).toBe(0) // Mon
    expect(kigaliWeekdayIndex("2026-12-22")).toBe(1) // Tue
    expect(kigaliWeekdayIndex("2026-12-23")).toBe(2) // Wed
    expect(kigaliWeekdayIndex("2026-12-24")).toBe(3) // Thu
    expect(kigaliWeekdayIndex("2026-12-25")).toBe(4) // Fri
    expect(kigaliWeekdayIndex("2026-12-26")).toBe(5) // Sat
    expect(kigaliWeekdayIndex("2026-12-27")).toBe(6) // Sun
  })
})
