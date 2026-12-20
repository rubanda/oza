import { QueueBoard } from "@/components/queue-board"
import { getOutOfServiceEquipment, getQueueJobs } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function QueuePage() {
  const { carWashId, isOwner } = await requireCarWashSession()
  const [jobs, outOfService] = await Promise.all([
    getQueueJobs(carWashId),
    getOutOfServiceEquipment(carWashId),
  ])

  return (
    <QueueBoard jobs={jobs} isOwner={isOwner} outOfService={outOfService} />
  )
}
