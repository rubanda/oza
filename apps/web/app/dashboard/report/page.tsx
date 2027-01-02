import { Suspense } from "react"

import { ReportBoard } from "@/components/report-board"
import { resolveReportRange, type ReportRangeParams } from "@/lib/dates"
import { getDailyReport } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default function ReportPage({
  searchParams,
}: {
  searchParams: Promise<ReportRangeParams>
}) {
  return (
    <Suspense fallback={<ReportLoading />}>
      <ReportPageContent searchParams={searchParams} />
    </Suspense>
  )
}

async function ReportPageContent({
  searchParams,
}: {
  searchParams: Promise<ReportRangeParams>
}) {
  const { carWashId, isOwner } = await requireCarWashSession()
  const params = await searchParams
  const selected = resolveReportRange(params)
  const report = await getDailyReport(carWashId, selected.from, selected.to)
  const pendingSettlements = report.pendingSettlements
  const pendingWorkers = new Set(
    pendingSettlements.map((row) => row.workerId)
  ).size
  const negativeNetTotal = pendingSettlements
    .filter((row) => row.net < 0)
    .reduce((sum, row) => sum + Math.abs(row.net), 0)
  const pendingCollect =
    negativeNetTotal > 0
      ? negativeNetTotal
      : pendingSettlements.length > 0
        ? report.totals.pendingRemittances
        : 0

  return (
    <ReportBoard
      data={{
        carWashName: report.carWash?.name ?? "Oza",
        showReceiptGrossAndPayouts:
          report.carWash?.showReceiptGrossAndPayouts ?? true,
        range: selected.range,
        from: selected.from,
        to: selected.to,
        isOwner,
        pendingWorkers,
        pendingCollect,
        pendingSettlements,
        workers: report.workers
          .filter((worker) => worker.isActive)
          .map((worker) => ({
            id: worker.id,
            name: worker.name,
          })),
        totals: report.totals,
        categories: report.categories,
        services: report.services,
        dailyCars: report.dailyCars,
        hourlyCars: report.hourlyCars,
        outstandingCredit: report.outstandingCredit.map((item) => ({
          id: item.id,
          plate: item.plate,
          chargedAmount: item.chargedAmount,
          customerName: item.customerName,
          customerPhone: item.customerPhone,
          notes: item.notes,
        })),
        expenses: report.expenses.map((expense) => ({
          id: expense.id,
          type: expense.type,
          customName: expense.customName,
          amount: expense.amount,
          note: expense.note,
          workerId: expense.workerId,
          occurredOn: expense.occurredOn,
          createdAt: expense.createdAt.toISOString(),
        })),
      }}
    />
  )
}

function ReportLoading() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5" aria-busy="true">
      <div className="h-10 w-40 animate-pulse bg-muted" />
      <div className="h-12 animate-pulse bg-muted" />
      <p className="text-sm text-muted-foreground">Loading report…</p>
      <div className="h-32 animate-pulse bg-card dark:bg-secondary" />
      <div className="h-64 animate-pulse bg-card dark:bg-secondary" />
    </div>
  )
}
