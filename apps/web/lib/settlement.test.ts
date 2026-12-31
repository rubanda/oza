import { describe, expect, it } from "vitest"

import {
  computeWorkerSettlementBreakdown,
  isDeferredCreditOwnerCut,
  ownerCutCountsTowardRemittance,
  settlementPeriodBounds,
} from "./settlement"

describe("settlementPeriodBounds", () => {
  it("returns the same day for daily", () => {
    expect(settlementPeriodBounds("DAILY", "2026-12-31")).toEqual({
      from: "2026-12-31",
      to: "2026-12-31",
    })
  })

  it("returns Mon–Sun for weekly", () => {
    // 2026-12-31 is Thursday
    expect(settlementPeriodBounds("WEEKLY", "2026-12-31")).toEqual({
      from: "2026-12-28",
      to: "2027-01-03",
    })
  })

  it("returns calendar month for monthly", () => {
    expect(settlementPeriodBounds("MONTHLY", "2026-12-31")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    })
  })
})

describe("credit wash remittance rules", () => {
  const creditJob = {
    settlementMode: "OWNER_CUT",
    paymentStatus: "CREDIT",
    remittedAt: null,
  }

  it("excludes credit washes when policy is EXCLUDE_UNTIL_PAID", () => {
    expect(ownerCutCountsTowardRemittance(creditJob, "EXCLUDE_UNTIL_PAID")).toBe(
      false
    )
    expect(
      isDeferredCreditOwnerCut(
        { ...creditJob, status: "DONE" },
        "EXCLUDE_UNTIL_PAID"
      )
    ).toBe(true)
  })

  it("includes credit washes when washer is responsible", () => {
    expect(
      ownerCutCountsTowardRemittance(creditJob, "WORKER_RESPONSIBLE")
    ).toBe(true)
    expect(
      isDeferredCreditOwnerCut(
        { ...creditJob, status: "DONE" },
        "WORKER_RESPONSIBLE"
      )
    ).toBe(false)
  })

  it("always includes collected customer payments until remitted", () => {
    expect(
      ownerCutCountsTowardRemittance(
        {
          settlementMode: "OWNER_CUT",
          paymentStatus: "CASH",
          remittedAt: null,
        },
        "EXCLUDE_UNTIL_PAID"
      )
    ).toBe(true)
  })

  it("excludes already remitted washes", () => {
    expect(
      ownerCutCountsTowardRemittance(
        {
          settlementMode: "OWNER_CUT",
          paymentStatus: "CREDIT",
          remittedAt: "2026-12-31T10:00:00.000Z",
        },
        "WORKER_RESPONSIBLE"
      )
    ).toBe(false)
  })
})

describe("computeWorkerSettlementBreakdown", () => {
  const jobs = [
    {
      id: "paid",
      chargedAmount: 6000,
      settlementMode: "OWNER_CUT" as const,
      paymentStatus: "CASH",
      remittedAt: null,
      status: "DONE",
    },
    {
      id: "credit",
      chargedAmount: 4500,
      settlementMode: "OWNER_CUT" as const,
      paymentStatus: "CREDIT",
      remittedAt: null,
      status: "DONE",
    },
  ]
  const assignments = [
    {
      washJobId: "paid",
      workerId: "w1",
      shareAmount: 3000,
      settlementStatus: "PENDING",
    },
    {
      washJobId: "credit",
      workerId: "w1",
      shareAmount: 2250,
      settlementStatus: "PENDING",
    },
  ]

  it("excludes credit from remittance and nets advances under EXCLUDE_UNTIL_PAID", () => {
    const breakdown = computeWorkerSettlementBreakdown(
      "w1",
      jobs,
      assignments,
      [{ workerId: "w1", amount: 500, settledAt: null }],
      "EXCLUDE_UNTIL_PAID"
    )

    expect(breakdown.remittanceOwed).toBe(3000)
    expect(breakdown.deferredCreditCut).toBe(2250)
    expect(breakdown.advances).toBe(500)
    expect(breakdown.net).toBe(-3500)
    expect(breakdown.settleableOwnerCutJobIds).toEqual(["paid"])
  })

  it("includes credit remittance when washer is responsible", () => {
    const breakdown = computeWorkerSettlementBreakdown(
      "w1",
      jobs,
      assignments,
      [{ workerId: "w1", amount: 500, settledAt: null }],
      "WORKER_RESPONSIBLE"
    )

    expect(breakdown.remittanceOwed).toBe(5250)
    expect(breakdown.deferredCreditCut).toBe(0)
    expect(breakdown.advances).toBe(500)
    expect(breakdown.net).toBe(-5750)
    expect(breakdown.settleableOwnerCutJobIds.sort()).toEqual([
      "credit",
      "paid",
    ])
  })

  it("carries unpaid counter share as money owed to the worker", () => {
    const breakdown = computeWorkerSettlementBreakdown(
      "w1",
      [
        {
          id: "counter",
          chargedAmount: 4000,
          settlementMode: "PAY_AT_COUNTER",
          paymentStatus: "CASH",
          remittedAt: null,
          status: "DONE",
        },
      ],
      [
        {
          washJobId: "counter",
          workerId: "w1",
          shareAmount: 2000,
          settlementStatus: "PENDING",
        },
      ],
      [],
      "EXCLUDE_UNTIL_PAID"
    )

    expect(breakdown.counterPayDue).toBe(2000)
    expect(breakdown.remittanceOwed).toBe(0)
    expect(breakdown.net).toBe(2000)
  })

  it("flows a previously deferred credit into remittance after customer pays", () => {
    const afterPay = computeWorkerSettlementBreakdown(
      "w1",
      [
        {
          id: "credit-now-cash",
          chargedAmount: 4500,
          settlementMode: "OWNER_CUT",
          paymentStatus: "MOMO",
          remittedAt: null,
          status: "DONE",
        },
      ],
      [
        {
          washJobId: "credit-now-cash",
          workerId: "w1",
          shareAmount: 2250,
          settlementStatus: "PENDING",
        },
      ],
      [],
      "EXCLUDE_UNTIL_PAID"
    )

    expect(afterPay.deferredCreditCut).toBe(0)
    expect(afterPay.remittanceOwed).toBe(2250)
    expect(afterPay.settleableOwnerCutJobIds).toEqual(["credit-now-cash"])
  })
})
