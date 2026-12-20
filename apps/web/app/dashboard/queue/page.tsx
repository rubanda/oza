import { QueueBoard } from "@/components/queue-board"
import { getQueueJobs } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function QueuePage() {
  const { carWashId, isOwner } = await requireCarWashSession()
  const jobs = await getQueueJobs(carWashId)
  return <QueueBoard jobs={jobs} isOwner={isOwner} />
}
