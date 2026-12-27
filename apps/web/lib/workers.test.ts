import { describe, expect, it } from "vitest"

import {
  workerDayStatus,
  workerDayStatusLabel,
  workerHasUnsettledBalance,
} from "@/lib/workers"

describe("worker day status", () => {
  it("shows no washes for idle workers with no activity", () => {
    const row = { cars: 0, earned: 0, advances: 0, net: 0 }
    expect(workerDayStatus(row)).toBe("idle")
    expect(workerDayStatusLabel(row)).toBe("No washes")
    expect(workerHasUnsettledBalance(row)).toBe(false)
  })

  it("keeps settled for workers who worked and have a zero balance", () => {
    const row = { cars: 2, earned: 3000, advances: 0, net: 0 }
    expect(workerDayStatus(row)).toBe("settled")
    expect(workerDayStatusLabel(row)).toBe("Settled")
    expect(workerHasUnsettledBalance(row)).toBe(false)
  })

  it("marks offsetting zero-net unsettled items as Not settled", () => {
    const row = {
      cars: 2,
      earned: 3000,
      remittanceOwed: 1500,
      counterPayDue: 1500,
      advances: 0,
      net: 0,
    }
    expect(workerHasUnsettledBalance(row)).toBe(true)
    expect(workerDayStatus(row)).toBe("unsettled")
    expect(workerDayStatusLabel(row)).toBe("Not settled")
  })

  it("still asks to collect when the worker owes money", () => {
    expect(
      workerDayStatus({ cars: 0, earned: 0, advances: 1000, net: -1000 })
    ).toBe("collect")
  })
})
