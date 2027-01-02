import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { db } from "@/db"
import {
  carWashes,
  expenses,
  vehicleCategories,
  vehicles,
  washJobs,
  washWorkers,
  workers,
} from "@/db/schema"
import { getDailyReport, getWorkersBoardData } from "@/lib/queries"
import { reportTotalsReconcile } from "@/lib/report"

const carWashId = "test-report-car-wash"
const workerDefaultId = "test-report-worker-default"
const workerPercentId = "test-report-worker-percent"
const categoryId = "test-report-category"
const vehicleId = "test-report-vehicle"

async function cleanup() {
  await db.delete(washWorkers).where(eq(washWorkers.carWashId, carWashId))
  await db.delete(washJobs).where(eq(washJobs.carWashId, carWashId))
  await db.delete(expenses).where(eq(expenses.carWashId, carWashId))
  await db.delete(vehicles).where(eq(vehicles.carWashId, carWashId))
  await db
    .delete(vehicleCategories)
    .where(eq(vehicleCategories.carWashId, carWashId))
  await db.delete(workers).where(eq(workers.carWashId, carWashId))
  await db.delete(carWashes).where(eq(carWashes.id, carWashId))
}

describe("getDailyReport", () => {
  beforeAll(async () => {
    await cleanup()
    await db.insert(carWashes).values({
      id: carWashId,
      name: "Report Test Wash",
      location: "Kigali",
    })
    await db.insert(workers).values([
      {
        id: workerDefaultId,
        carWashId,
        name: "Default Worker",
        commissionType: "DEFAULT",
      },
      {
        id: workerPercentId,
        carWashId,
        name: "Percent Worker",
        commissionType: "PERCENT",
        commissionValue: 40,
      },
    ])
    await db.insert(vehicleCategories).values({
      id: categoryId,
      carWashId,
      name: "Small Car",
      basePrice: 3000,
      ownerCutAmount: 1500,
      workerDefaultShare: 1500,
    })
    await db.insert(vehicles).values({
      id: vehicleId,
      carWashId,
      plate: "TESTREPORT1",
      categoryId,
    })

    await db.insert(washJobs).values([
      {
        id: "job-unpaid-owner-cut",
        carWashId,
        vehicleId,
        plate: "TESTREPORT1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "OWNER_CUT",
        status: "DONE",
        // Customer paid the washer; cut not yet remitted to the owner.
        paymentStatus: "CASH",
        startedAt: new Date("2026-12-20T08:00:00+02:00"),
      },
      {
        id: "job-percent-remitted",
        carWashId,
        vehicleId,
        plate: "TESTREPORT1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "OWNER_CUT",
        status: "DONE",
        paymentStatus: "CASH",
        remittedAt: new Date("2026-12-20T09:00:00+02:00"),
        startedAt: new Date("2026-12-20T08:30:00+02:00"),
      },
      {
        id: "job-counter-momo",
        carWashId,
        vehicleId,
        plate: "TESTREPORT1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "PAY_AT_COUNTER",
        status: "DONE",
        paymentStatus: "MOMO",
        startedAt: new Date("2026-12-21T08:00:00+02:00"),
      },
      {
        id: "job-counter-unpaid",
        carWashId,
        vehicleId,
        plate: "TESTREPORT1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "PAY_AT_COUNTER",
        status: "DONE",
        paymentStatus: "UNPAID",
        startedAt: new Date("2026-12-21T09:00:00+02:00"),
      },
      {
        id: "job-voided",
        carWashId,
        vehicleId,
        plate: "TESTREPORT1",
        categoryId,
        categoryName: "Small Car",
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        settlementMode: "OWNER_CUT",
        status: "VOIDED",
        paymentStatus: "CASH",
        remittedAt: new Date("2026-12-21T10:00:00+02:00"),
        startedAt: new Date("2026-12-21T09:30:00+02:00"),
      },
    ])

    await db.insert(washWorkers).values([
      {
        id: "assign-unpaid",
        carWashId,
        washJobId: "job-unpaid-owner-cut",
        workerId: workerDefaultId,
        shareAmount: 1500,
      },
      {
        id: "assign-percent",
        carWashId,
        washJobId: "job-percent-remitted",
        workerId: workerPercentId,
        shareAmount: 1200,
      },
      {
        id: "assign-momo",
        carWashId,
        washJobId: "job-counter-momo",
        workerId: workerDefaultId,
        shareAmount: 1500,
      },
      {
        id: "assign-counter-unpaid",
        carWashId,
        washJobId: "job-counter-unpaid",
        workerId: workerDefaultId,
        shareAmount: 1500,
      },
      {
        id: "assign-voided",
        carWashId,
        washJobId: "job-voided",
        workerId: workerDefaultId,
        shareAmount: 1500,
      },
    ])

    await db.insert(expenses).values([
      {
        id: "expense-day-1",
        carWashId,
        type: "WATER",
        amount: 1000,
        occurredOn: "2026-12-20",
      },
      {
        id: "expense-advance",
        carWashId,
        type: "ADVANCE",
        amount: 500,
        workerId: workerDefaultId,
        occurredOn: "2026-12-21",
      },
    ])
  })

  afterAll(async () => {
    await cleanup()
  })

  it("reconciles a single historical day with percent commission and remittance", async () => {
    const report = await getDailyReport(carWashId, "2026-12-20", "2026-12-20")

    expect(report.totals.cars).toBe(2)
    expect(report.totals.gross).toBe(6000)
    expect(report.totals.workerEarnings).toBe(2700)
    expect(report.totals.ownerCut).toBe(3300)
    expect(report.totals.pendingRemittances).toBe(1500)
    expect(report.totals.ownerCollected).toBe(1800)
    expect(report.totals.cash).toBe(1800)
    expect(report.totals.expenses).toBe(1000)
    expect(report.totals.netOwnerProfit).toBe(800)
    expect(reportTotalsReconcile(report.totals)).toBe(true)
    expect(report.dailyCars).toHaveLength(7)
    expect(report.dailyCars[0]?.date).toBe("2026-12-14")
    expect(report.dailyCars[0]?.cars).toBe(0)
    expect(report.dailyCars[6]).toEqual({
      date: "2026-12-20",
      cars: 2,
      gross: 6000,
    })
    expect(report.hourlyCars.find((point) => point.hour === 8)).toEqual({
      hour: 8,
      cars: 2,
      gross: 6000,
    })
    expect(report.pendingSettlements).toEqual([
      {
        workerId: workerDefaultId,
        workerName: "Default Worker",
        date: "2026-12-20",
        cars: 1,
        remittanceOwed: 1500,
        advances: 0,
        counterPayDue: 0,
        net: -1500,
      },
    ])
  })

  it("reconciles a multi-day range as the sum of its single days", async () => {
    const dayOne = await getDailyReport(carWashId, "2026-12-20", "2026-12-20")
    const dayTwo = await getDailyReport(carWashId, "2026-12-21", "2026-12-21")
    const period = await getDailyReport(carWashId, "2026-12-20", "2026-12-21")

    expect(period.totals.cars).toBe(4)
    expect(period.totals.gross).toBe(dayOne.totals.gross + dayTwo.totals.gross)
    expect(period.totals.workerEarnings).toBe(
      dayOne.totals.workerEarnings + dayTwo.totals.workerEarnings
    )
    expect(period.totals.ownerCut).toBe(
      dayOne.totals.ownerCut + dayTwo.totals.ownerCut
    )
    expect(period.totals.ownerCollected).toBe(
      dayOne.totals.ownerCollected + dayTwo.totals.ownerCollected
    )
    expect(period.totals.pendingRemittances).toBe(1500)
    expect(period.totals.unpaidCounter).toBe(1500)
    expect(period.totals.mobileMoney).toBe(1500)
    // ADVANCE is tracked in worker settlement, not operating expense.
    expect(period.totals.expenses).toBe(1000)
    expect(period.totals.advances).toBe(500)
    expect(period.totals.netOwnerProfit).toBe(
      period.totals.ownerCollected - period.totals.expenses
    )
    expect(reportTotalsReconcile(period.totals)).toBe(true)
    expect(reportTotalsReconcile(dayTwo.totals)).toBe(true)
    expect(period.services.wash.cars).toBe(4)
    expect(period.dailyCars).toEqual([
      { date: "2026-12-20", cars: 2, gross: 6000 },
      { date: "2026-12-21", cars: 2, gross: 6000 },
    ])
    expect(period.hourlyCars).toEqual([])
    expect(period.pendingSettlements).toContainEqual(
      expect.objectContaining({
        workerId: workerDefaultId,
        date: "2026-12-20",
        remittanceOwed: 1500,
        net: -1500,
      })
    )
    expect(
      period.pendingSettlements.some((row) => row.workerId === workerPercentId)
    ).toBe(false)
  })

  it("surfaces earlier unsettled days on getWorkersBoardData", async () => {
    const board = await getWorkersBoardData(carWashId, "2026-12-21")
    const defaultWorker = board.rows.find(
      (row) => row.worker.id === workerDefaultId
    )
    expect(defaultWorker?.otherUnsettledDays).toEqual([
      {
        date: "2026-12-20",
        cars: 1,
        earned: 1500,
        remittanceOwed: 1500,
        deferredCreditCut: 0,
        advances: 0,
        counterPayDue: 0,
        net: -1500,
      },
    ])
    const percentWorker = board.rows.find(
      (row) => row.worker.id === workerPercentId
    )
    expect(percentWorker?.otherUnsettledDays).toEqual([])
  })
})
