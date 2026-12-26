import { QueueBoard } from "@/components/queue-board"
import { parseEnabledPaymentMethods } from "@/lib/payment-methods"
import {
  getCarWash,
  getOutOfServiceEquipment,
  getQueueJobs,
} from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function QueuePage() {
  const { carWashId, isOwner } = await requireCarWashSession()
  const [jobs, outOfService, carWash] = await Promise.all([
    getQueueJobs(carWashId),
    getOutOfServiceEquipment(carWashId),
    getCarWash(carWashId),
  ])

  return (
    <QueueBoard
      jobs={jobs}
      isOwner={isOwner}
      outOfService={outOfService}
      enabledPaymentMethods={parseEnabledPaymentMethods(
        carWash?.enabledPaymentMethods
      )}
    />
  )
}
