import { ReportBoard } from "@/components/report-board"
import { resolveReportRange, type ReportRangeParams } from "@/lib/dates"
import { getDailyReport, getWorkerDayBreakdown } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<ReportRangeParams>
}) {
  const { carWashId, isOwner } = await requireCarWashSession()
  const params = await searchParams
  const selected = resolveReportRange(params)
  const report = await getDailyReport(carWashId, selected.from, selected.to)
  const pendingRows =
    selected.from === selected.to
      ? (await getWorkerDayBreakdown(carWashId, selected.from)).filter(
          (row) => row.net < 0
        )
      : []
  const pendingWorkers = pendingRows.length
  const pendingCollect = pendingRows.reduce(
    (sum, row) => sum + Math.abs(row.net),
    0
  )

  return (
    <ReportBoard
      data={{
        carWashName: report.carWash?.name ?? "Oza",
        range: selected.range,
        from: selected.from,
        to: selected.to,
        isOwner,
        pendingWorkers,
        pendingCollect,
        workers: report.workers
          .filter((worker) => worker.isActive)
          .map((worker) => ({
            id: worker.id,
            name: worker.name,
          })),
        totals: report.totals,
        categories: report.categories,
        expenses: report.expenses.map((expense) => ({
          id: expense.id,
          type: expense.type,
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
