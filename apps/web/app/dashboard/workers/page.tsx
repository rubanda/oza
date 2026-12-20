import { WorkersBoard } from "@/components/workers-board"
import { getWorkerDayBreakdown } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function WorkersPage() {
  const { carWashId } = await requireCarWashSession()
  const rows = await getWorkerDayBreakdown(carWashId)
  return (
    <WorkersBoard
      rows={rows.filter(
        (row) =>
          row.worker.isActive ||
          row.cars > 0 ||
          row.net !== 0 ||
          row.advances > 0
      )}
    />
  )
}
