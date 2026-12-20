import { NewWashForm } from "@/components/new-wash-form"
import { getNewWashPageData } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function NewWashPage() {
  const { carWashId } = await requireCarWashSession()
  const data = await getNewWashPageData(carWashId)

  if (!data.carWash) {
    return <p>Car wash not found.</p>
  }

  if (data.categories.length === 0) {
    return <p>Add a vehicle category in Settings before logging washes.</p>
  }

  return (
    <NewWashForm
      categories={data.categories}
      workers={data.workers}
      defaultSettlementMode={data.carWash.defaultSettlementMode}
    />
  )
}
