import { ReportBoard } from "@/components/report-board"
import { kigaliToday } from "@/lib/dates"
import { getDailyReport } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const { carWashId, isOwner } = await requireCarWashSession()
  const params = await searchParams
  const date =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : kigaliToday()
  const report = await getDailyReport(carWashId, date)

  return (
    <ReportBoard
      data={{
        carWashName: report.carWash?.name ?? "Oza",
        date: report.date,
        isOwner,
        workers: report.workers.map((worker) => ({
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
        })),
      }}
    />
  )
}
