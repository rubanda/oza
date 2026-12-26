import { describe, expect, it } from "vitest"

import {
  fullWorkerNames,
  isStaleWash,
  staleWashLabel,
  STALE_WASH_MS,
} from "@/lib/wash"

const now = Date.parse("2026-12-24T18:00:00.000Z")

describe("stale wash detection", () => {
  it("flags an in-progress wash older than the stale threshold", () => {
    expect(
      isStaleWash(
        {
          status: "IN_PROGRESS",
          paymentStatus: "UNPAID",
          startedAt: new Date(now - STALE_WASH_MS).toISOString(),
        },
        now
      )
    ).toBe(true)
  })

  it("does not flag a recent in-progress wash", () => {
    expect(
      isStaleWash(
        {
          status: "IN_PROGRESS",
          paymentStatus: "UNPAID",
          startedAt: new Date(now - STALE_WASH_MS + 60_000).toISOString(),
        },
        now
      )
    ).toBe(false)
  })

  it("flags a long-unpaid done wash and ignores voided washes", () => {
    expect(
      isStaleWash(
        {
          status: "DONE",
          paymentStatus: "UNPAID",
          startedAt: new Date(now - STALE_WASH_MS - 1).toISOString(),
        },
        now
      )
    ).toBe(true)
    expect(
      isStaleWash(
        {
          status: "VOIDED",
          paymentStatus: "UNPAID",
          startedAt: new Date(now - STALE_WASH_MS - 1).toISOString(),
        },
        now
      )
    ).toBe(false)
  })

  it("labels overdue and stale unpaid washes", () => {
    expect(
      staleWashLabel({ status: "IN_PROGRESS", paymentStatus: "UNPAID" })
    ).toBe("Overdue")
    expect(staleWashLabel({ status: "DONE", paymentStatus: "UNPAID" })).toBe(
      "Stale unpaid"
    )
  })
})

describe("worker names", () => {
  it("keeps full worker names for queue cards and modals", () => {
    expect(
      fullWorkerNames([
        { workerName: "Jean Bosco" },
        { workerName: "Aline Uwase" },
      ])
    ).toBe("Jean Bosco, Aline Uwase")
  })
})
