import { EquipmentBoard } from "@/components/equipment-board"
import { getEquipmentBoardData } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function EquipmentPage() {
  const { carWashId, isOwner } = await requireCarWashSession()
  const data = await getEquipmentBoardData(carWashId)

  return (
    <EquipmentBoard
      items={data.items}
      hasAnyEquipment={data.hasAnyEquipment}
      isOwner={isOwner}
    />
  )
}
