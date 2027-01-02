import { describe, expect, it } from "vitest"

import {
  buildWhatsAppShareUrl,
  computeDailyCarsSeries,
  computeHourlyCarsSeries,
  computeReportTotals,
  computeWeekdayCarsSeries,
  formatReportSummary,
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
  it("defers unpaid owner-cut washes under EXCLUDE_UNTIL_PAID (default)", () => {
    const { totals } = computeReportTotals(
      [job({ id: "wash-1", paymentStatus: "UNPAID" })],
      [shares("wash-1", 1500)],
      []
    )

    expect(totals.gross).toBe(3000)
    expect(totals.workerEarnings).toBe(1500)
    expect(totals.ownerCut).toBe(1500)
    expect(totals.deferredCredit).toBe(1500)
    expect(totals.pendingRemittances).toBe(0)
    expect(totals.ownerCollected).toBe(0)
    expect(totals.netOwnerProfit).toBe(0)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("keeps unpaid owner-cut washes as pending remittance when washer is responsible", () => {
    const { totals } = computeReportTotals(
      [job({ id: "wash-1", paymentStatus: "UNPAID" })],
      [shares("wash-1", 1500)],
      [],
      "WORKER_RESPONSIBLE"
    )

    expect(totals.pendingRemittances).toBe(1500)
    expect(totals.deferredCredit).toBe(0)
    expect(totals.ownerCollected).toBe(0)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("never counts unremitted credit as collected income", () => {
    const { totals } = computeReportTotals(
      [job({ id: "credit-1", paymentStatus: "CREDIT" })],
      [shares("credit-1", 1500)],
      []
    )

    expect(totals.ownerCollected).toBe(0)
    expect(totals.creditCollected).toBe(0)
    expect(totals.deferredCredit).toBe(1500)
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

    expect(totals.mobileMoney).toBe(1500)
    expect(totals.pendingRemittances).toBe(0)
    expect(totals.ownerCollected).toBe(1500)
    expect(totals.netOwnerProfit).toBe(1500)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("derives owner cut from charged amount minus worker shares for custom commissions", () => {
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
    expect(totals.ownerCut).toBe(1800)
    expect(totals.ownerCollected).toBe(1800)
    expect(totals.cash).toBe(1800)
    expect(totals.netOwnerProfit).toBe(1800)
    expect(totals.gross).toBe(totals.workerEarnings + totals.ownerCut)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("reconciles legacy rows whose stored owner cut does not match worker shares", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "legacy-percent",
          chargedAmount: 3000,
          ownerExpectedCut: 1500,
          paymentStatus: "CASH",
          remittedAt: "2026-12-20T08:00:00.000Z",
        }),
        job({
          id: "legacy-pending",
          chargedAmount: 3000,
          ownerExpectedCut: 1400,
          paymentStatus: "UNPAID",
        }),
      ],
      [shares("legacy-percent", 1200), shares("legacy-pending", 1500)],
      []
    )

    expect(totals.gross).toBe(6000)
    expect(totals.workerEarnings).toBe(2700)
    expect(totals.ownerCut).toBe(3300)
    expect(totals.ownerCollected).toBe(1800)
    expect(totals.deferredCredit).toBe(1500)
    expect(totals.pendingRemittances).toBe(0)
    expect(totals.cash).toBe(1800)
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

    expect(totals.cash).toBe(1500)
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
    expect(totals.creditCollected).toBe(0)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("counts MoMo and Airtel counter payments as collected owner cuts", () => {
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

    expect(totals.mobileMoney).toBe(5500)
    expect(totals.ownerCollected).toBe(5500)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("buckets remitted owner cuts by recorded payment method", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "cash-remitted",
          paymentStatus: "CASH",
          remittedAt: "2026-12-24T10:00:00.000Z",
        }),
        job({
          id: "momo-remitted",
          paymentStatus: "MOMO",
          remittedAt: "2026-12-24T11:00:00.000Z",
        }),
        job({
          id: "credit-remitted",
          paymentStatus: "CREDIT",
          remittedAt: "2026-12-24T12:00:00.000Z",
        }),
        job({
          id: "unpaid-remitted",
          paymentStatus: "UNPAID",
          remittedAt: "2026-12-24T13:00:00.000Z",
        }),
        job({
          id: "status-remitted",
          paymentStatus: "REMITTED",
        }),
      ],
      [
        shares("cash-remitted", 1500),
        shares("momo-remitted", 1500),
        shares("credit-remitted", 1500),
        shares("unpaid-remitted", 1500),
        shares("status-remitted", 1500),
      ],
      []
    )

    expect(totals.ownerCollected).toBe(7500)
    expect(totals.cash).toBe(1500)
    expect(totals.mobileMoney).toBe(1500)
    // Remitted credit/unpaid came from the washer, not the customer.
    expect(totals.creditCollected).toBe(0)
    expect(totals.remittedCollected).toBe(4500)
    expect(totals.pendingRemittances).toBe(0)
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

  it("subtracts operating expenses from collected owner revenue", () => {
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
    expect(totals.advances).toBe(0)
    expect(totals.ownerCollected).toBe(1500)
    expect(totals.netOwnerProfit).toBe(0)
    expect(reportTotalsReconcile(totals)).toBe(true)
  })

  it("counts advances once in worker balance, not again as owner expense", () => {
    const { totals } = computeReportTotals(
      [
        job({
          id: "wash-1",
          paymentStatus: "CASH",
          remittedAt: "2026-12-20T10:00:00.000Z",
        }),
      ],
      [shares("wash-1", 1500)],
      [
        { amount: 1000, type: "WATER" },
        { amount: 500, type: "ADVANCE", settledAt: "2026-12-20T12:00:00.000Z" },
        { amount: 200, type: "ADVANCE", settledAt: null },
      ]
    )

    expect(totals.expenses).toBe(1000)
    expect(totals.advances).toBe(700)
    expect(totals.advancesOutstanding).toBe(200)
    expect(totals.ownerCollected).toBe(1500)
    // Advance recovery is netted in settlement, not deducted from net profit.
    expect(totals.netOwnerProfit).toBe(500)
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
    expect(period.totals.deferredCredit).toBe(4000)
    expect(period.totals.pendingRemittances).toBe(0)
    expect(period.totals.ownerCut).toBe(8300)
    expect(period.totals.ownerCollected).toBe(4300)
    expect(period.totals.cash).toBe(1800)
    expect(period.totals.mobileMoney).toBe(2500)
    expect(period.totals.netOwnerProfit).toBe(-5700)
    expect(reportTotalsReconcile(period.totals)).toBe(true)
    expect(reportTotalsReconcile(dayOne.totals)).toBe(true)
    expect(reportTotalsReconcile(dayTwo.totals)).toBe(true)
  })

  it("summarizes wash, cleaning, and simonize add-on totals excluding voided jobs", () => {
    const { services } = computeReportTotals(
      [
        job({
          id: "w1",
          serviceType: "WASH",
          simonize: true,
          simonizePrice: 1000,
          chargedAmount: 5000,
        }),
        job({
          id: "c1",
          serviceType: "CLEANING",
          simonize: false,
          simonizePrice: 0,
          chargedAmount: 3000,
        }),
        job({
          id: "c2",
          serviceType: "CLEANING",
          simonize: true,
          simonizePrice: 1000,
          chargedAmount: 4000,
        }),
        job({
          id: "v1",
          status: "VOIDED",
          serviceType: "WASH",
          simonize: true,
          simonizePrice: 1000,
          chargedAmount: 5000,
        }),
      ],
      [
        shares("w1", 2500),
        shares("c1", 1500),
        shares("c2", 2000),
        shares("v1", 2500),
      ],
      []
    )

    expect(services).toEqual({
      wash: { cars: 1, charged: 5000 },
      cleaning: { cars: 2, charged: 7000 },
      simonize: { cars: 2, revenue: 2000 },
    })
  })
})

describe("report car arrival series", () => {
  it("zero-fills empty days, excludes voided washes, and respects Kigali midnight rollover", () => {
    const series = computeDailyCarsSeries(
      [
        {
          startedAt: "2026-12-20T22:30:00Z", // 2026-12-21 00:30 Kigali
          chargedAmount: 3000,
          status: "DONE",
        },
        {
          startedAt: "2026-12-21T08:00:00+02:00",
          chargedAmount: 5000,
          status: "DONE",
        },
        {
          startedAt: "2026-12-22T09:00:00+02:00",
          chargedAmount: 4000,
          status: "VOIDED",
        },
      ],
      "2026-12-20",
      "2026-12-22"
    )

    expect(series).toEqual([
      { date: "2026-12-20", cars: 0, gross: 0 },
      { date: "2026-12-21", cars: 2, gross: 8000 },
      { date: "2026-12-22", cars: 0, gross: 0 },
    ])
  })

  it("defaults hourly buckets to 07..19 and expands for off-hour washes while excluding voided", () => {
    const empty = computeHourlyCarsSeries([])
    expect(empty).toHaveLength(13)
    expect(empty[0]).toEqual({ hour: 7, cars: 0, gross: 0 })
    expect(empty[empty.length - 1]).toEqual({ hour: 19, cars: 0, gross: 0 })

    const expanded = computeHourlyCarsSeries([
      {
        startedAt: "2026-12-20T05:15:00+02:00",
        chargedAmount: 3000,
        status: "DONE",
      },
      {
        startedAt: "2026-12-20T21:45:00+02:00",
        chargedAmount: 5000,
        status: "DONE",
      },
      {
        startedAt: "2026-12-20T23:10:00+02:00",
        chargedAmount: 9000,
        status: "VOIDED",
      },
    ])

    expect(expanded[0]).toEqual({ hour: 5, cars: 1, gross: 3000 })
    expect(expanded[expanded.length - 1]).toEqual({
      hour: 21,
      cars: 1,
      gross: 5000,
    })
  })

  it("aggregates weekday series with 1-decimal averageCars per weekday", () => {
    const daily = [
      { date: "2026-12-14", cars: 2, gross: 6000 }, // Mon
      { date: "2026-12-21", cars: 3, gross: 9000 }, // Mon
      { date: "2026-12-22", cars: 4, gross: 12000 }, // Tue
      { date: "2026-12-26", cars: 5, gross: 15000 }, // Sat
      { date: "2026-12-19", cars: 0, gross: 0 }, // Sat
      { date: "2026-12-12", cars: 2, gross: 6000 }, // Sat
    ]
    const weekday = computeWeekdayCarsSeries(daily)

    expect(weekday).toHaveLength(7)
    expect(weekday[0]).toEqual({
      weekday: 0,
      label: "Mon",
      cars: 5,
      days: 2,
      averageCars: 2.5,
      gross: 15000,
    })
    expect(weekday[1]).toEqual({
      weekday: 1,
      label: "Tue",
      cars: 4,
      days: 1,
      averageCars: 4,
      gross: 12000,
    })
    expect(weekday[5]).toEqual({
      weekday: 5,
      label: "Sat",
      cars: 7,
      days: 3,
      averageCars: 2.3,
      gross: 21000,
    })
    expect(weekday[6]).toEqual({
      weekday: 6,
      label: "Sun",
      cars: 0,
      days: 0,
      averageCars: 0,
      gross: 0,
    })
  })
})

describe("report WhatsApp share formatting", () => {
  const sampleTotals = {
    cars: 10,
    gross: 60000,
    ownerCollected: 36500,
    expenses: 1000,
    netOwnerProfit: 35500,
  }

  it("formats a compact monospace table with Cars, Owner's cut collected, Operating expense, and Net for owners", () => {
    const text = formatReportSummary({
      carWashName: "KOBWA",
      periodLabel: "23 Dec 2026 – 29 Dec 2026",
      isOwner: true,
      totals: sampleTotals,
    })

    expect(text).toBe(
      [
        "*KOBWA*",
        "23 Dec 2026 – 29 Dec 2026",
        "",
        "```",
        "Metric                |      Value",
        "----------------------+-----------",
        "Cars                  |         10",
        "Owner's cut collected | 36,500 RWF",
        "Operating expense     |  1,000 RWF",
        "Net                   | 35,500 RWF",
        "```",
      ].join("\n")
    )
    expect(text).not.toContain("Gross")
    expect(text).not.toContain("60,000 RWF")
    expect(text).not.toContain("Payments")
    expect(text).not.toContain("By vehicle")
    expect(text).not.toContain("By service")
    expect(text).not.toContain("Worker earnings")
  })

  it("omits Owner's cut collected and Net for managers", () => {
    const text = formatReportSummary({
      carWashName: "KOBWA",
      periodLabel: "Tue, Dec 29",
      isOwner: false,
      totals: sampleTotals,
    })

    expect(text).toBe(
      [
        "*KOBWA*",
        "Tue, Dec 29",
        "",
        "```",
        "Metric            |      Value",
        "------------------+-----------",
        "Cars              |         10",
        "Gross             | 60,000 RWF",
        "Operating expense |  1,000 RWF",
        "```",
      ].join("\n")
    )
    expect(text).not.toContain("Owner's cut collected")
    expect(text).not.toContain("Total income")
    expect(text).not.toContain("36,500 RWF")
    expect(text).not.toContain("Net")
    expect(text).not.toContain("35,500 RWF")
  })

  it("builds a properly URL-encoded wa.me share link that round-trips the table", () => {
    const message = formatReportSummary({
      carWashName: "KOBWA",
      periodLabel: "Tue, Dec 29",
      isOwner: true,
      totals: sampleTotals,
    })
    const url = buildWhatsAppShareUrl(message)

    expect(url.startsWith("https://wa.me/?text=")).toBe(true)
    expect(new URL(url).searchParams.get("text")).toBe(message)
  })
})
