import { describe, expect, it } from "vitest"

import {
  addKigaliDays,
  customRangeBounds,
  kigaliToday,
  lastKigaliDays,
  resolveReportRange,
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
