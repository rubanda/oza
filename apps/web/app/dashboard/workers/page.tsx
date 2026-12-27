import { WorkersBoard } from "@/components/workers-board"
import { firstSearchParam, isKigaliDate, kigaliToday } from "@/lib/dates"
import { getWorkersBoardData } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function WorkersPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>
}) {
  const { carWashId } = await requireCarWashSession()
  const params = await searchParams
  const today = kigaliToday()
  const rawDate = firstSearchParam(params.date)
  const selectedDate = isKigaliDate(rawDate)
    ? rawDate > today
      ? today
      : rawDate
    : today
  const { date, rows } = await getWorkersBoardData(carWashId, selectedDate)
  return (
    <WorkersBoard
      date={date}
      rows={rows.filter(
        (row) =>
          row.worker.isActive ||
          row.cars > 0 ||
          row.net !== 0 ||
          row.advances > 0 ||
          row.remittanceOwed > 0 ||
          row.counterPayDue > 0 ||
          row.otherUnsettledDays.length > 0
      )}
    />
  )
}
