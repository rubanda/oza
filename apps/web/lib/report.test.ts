import { describe, expect, it } from "vitest"

import {
  computeReportTotals,
  reportTotalsReconcile,
  type ReportAssignmentInput,
  type ReportJobInput,
} from "./report"

function job(
  overrides: Partial<ReportJobInput> & Pick<ReportJobInput, "id">
): ReportJobInput {
  return {
    chargedAmount: 3000,
    ownerExpectedCut: 1500,
    settlementMode: "OWNER_CUT",
    status: "DONE",
    paymentStatus: "UNPAID",
    remittedAt: null,
    categoryName: "Small Car",
    ...overrides,
  }
}

function shares(washJobId: string, shareAmount: number): ReportAssignmentInput {
  return { washJobId, shareAmount }
}

describe("computeReportTotals", () => {
  it("reconciles an unpaid owner-cut wash on a single day", () => {
    const { totals } = computeReportTotals(
      [job({ id: "wash-1", paymentStatus: "UNPAID" })],
      [shares("wash-1", 1500)],
      []
    )

    expect(totals.gross).toBe(3000)
    expect(totals.workerEarnings).toBe(1500)
    expect(totals.ownerCut).toBe(1500)
    expect(totals.pendingRemittances).toBe(1500)
    expect(totals.ownerCollected).toBe(0)
    expect(totals.netOwnerProfit).toBe(0)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("counts remitted owner cuts as collected owner revenue", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "wash-1",
          paymentStatus: "MOMO",
          remittedAt: "2026-12-24T10:00:00.000Z",
        }),
      ],
      [shares("wash-1", 1500)],
      []
    )

    expect(totals.mobileMoney).toBe(3000)
    expect(totals.pendingRemittances).toBe(0)
    expect(totals.ownerCollected).toBe(1500)
    expect(totals.netOwnerProfit).toBe(1500)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("uses the snapshotted owner cut when a percent commission changes worker pay", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "eric-small",
          paymentStatus: "CASH",
          remittedAt: "2026-12-21T08:00:00.000Z",
        }),
      ],
      [shares("eric-small", 1200)],
      []
    )

    expect(totals.gross).toBe(3000)
    expect(totals.workerEarnings).toBe(1200)
    expect(totals.ownerCut).toBe(1500)
    expect(totals.ownerCollected).toBe(1500)
    expect(totals.cash).toBe(3000)
    expect(totals.netOwnerProfit).toBe(1500)
    expect(totals.gross - totals.workerEarnings).toBe(1800)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("collects counter cash as charged amount minus worker shares", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "counter-1",
          settlementMode: "PAY_AT_COUNTER",
          paymentStatus: "CASH",
        }),
      ],
      [shares("counter-1", 1500)],
      []
    )

    expect(totals.cash).toBe(3000)
    expect(totals.ownerCut).toBe(1500)
    expect(totals.ownerCollected).toBe(1500)
    expect(totals.unpaidCounter).toBe(0)
    expect(totals.pendingRemittances).toBe(0)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("keeps unpaid and credit counter washes out of collected owner revenue", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "unpaid-counter",
          settlementMode: "PAY_AT_COUNTER",
          paymentStatus: "UNPAID",
        }),
        job({
          id: "credit-counter",
          settlementMode: "PAY_AT_COUNTER",
          paymentStatus: "CREDIT",
          chargedAmount: 5000,
          ownerExpectedCut: 2500,
          categoryName: "SUV",
        }),
      ],
      [shares("unpaid-counter", 1500), shares("credit-counter", 2000)],
      []
    )

    expect(totals.ownerCut).toBe(4500)
    expect(totals.unpaidCounter).toBe(4500)
    expect(totals.ownerCollected).toBe(0)
    expect(totals.cash).toBe(0)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("counts MoMo and Airtel counter payments as collected", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "momo",
          settlementMode: "PAY_AT_COUNTER",
          paymentStatus: "MOMO",
        }),
        job({
          id: "airtel",
          settlementMode: "PAY_AT_COUNTER",
          paymentStatus: "AIRTEL_MONEY",
          chargedAmount: 8000,
          ownerExpectedCut: 4000,
          categoryName: "Big Truck",
        }),
      ],
      [shares("momo", 1500), shares("airtel", 4000)],
      []
    )

    expect(totals.mobileMoney).toBe(11000)
    expect(totals.ownerCollected).toBe(5500)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("excludes voided washes from every total", () => {
    const { totals, categories } = computeReportTotals(
      [
        job({
          id: "voided",
          status: "VOIDED",
          paymentStatus: "CASH",
          remittedAt: "2026-12-24T10:00:00.000Z",
        }),
        job({
          id: "kept",
          paymentStatus: "UNPAID",
        }),
      ],
      [shares("voided", 1500), shares("kept", 1500)],
      []
    )

    expect(totals.cars).toBe(1)
    expect(totals.gross).toBe(3000)
    expect(totals.workerEarnings).toBe(1500)
    expect(totals.cash).toBe(0)
    expect(categories).toEqual([{ name: "Small Car", cars: 1, charged: 3000 }])
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("subtracts expenses, including worker advances, from collected owner revenue", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "wash-1",
          paymentStatus: "CASH",
          remittedAt: "2026-12-20T10:00:00.000Z",
        }),
      ],
      [shares("wash-1", 1500)],
      [{ amount: 1000 }, { amount: 500 }]
    )

    expect(totals.expenses).toBe(1500)
    expect(totals.ownerCollected).toBe(1500)
    expect(totals.netOwnerProfit).toBe(0)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("reconciles a mixed multi-day period the same way as a single day", () => {
    const jobs = [
      job({
        id: "d1-pending",
        chargedAmount: 8000,
        ownerExpectedCut: 4000,
        categoryName: "Big Truck",
        paymentStatus: "UNPAID",
      }),
      job({
        id: "d1-percent",
        paymentStatus: "CASH",
        remittedAt: "2026-12-21T09:00:00.000Z",
      }),
      job({
        id: "d2-counter",
        settlementMode: "PAY_AT_COUNTER",
        paymentStatus: "MOMO",
        chargedAmount: 5000,
        ownerExpectedCut: 2500,
        categoryName: "SUV",
      }),
      job({
        id: "d2-void",
        status: "VOIDED",
        paymentStatus: "CASH",
      }),
    ]
    const assignments = [
      shares("d1-pending", 4000),
      shares("d1-percent", 1200),
      shares("d2-counter", 2500),
      shares("d2-void", 1500),
    ]
    const expenses = [{ amount: 10000 }]

    const period = computeReportTotals(jobs, assignments, expenses)
    const dayOne = computeReportTotals(jobs.slice(0, 2), assignments, [])
    const dayTwo = computeReportTotals(jobs.slice(2), assignments, expenses)

    expect(period.totals.gross).toBe(dayOne.totals.gross + dayTwo.totals.gross)
    expect(period.totals.ownerCut).toBe(
      dayOne.totals.ownerCut + dayTwo.totals.ownerCut
    )
    expect(period.totals.ownerCollected).toBe(
      dayOne.totals.ownerCollected + dayTwo.totals.ownerCollected
    )
    expect(period.totals.pendingRemittances).toBe(4000)
    expect(period.totals.ownerCut).toBe(8000)
    expect(period.totals.ownerCollected).toBe(4000)
    expect(period.totals.netOwnerProfit).toBe(-6000)
    expect(reportTotalsReconcile(period.totals)).toBe(true)
    expect(reportTotalsReconcile(dayOne.totals)).toBe(true)
    expect(reportTotalsReconcile(dayTwo.totals)).toBe(true)
  })
})
