import { SettingsForms } from "@/components/settings-forms"
import { getSettingsData } from "@/actions/settings"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  if (!data.carWash) {
    return <p>Car wash not found.</p>
  }

  return (
    <SettingsForms
      carWash={data.carWash}
      categories={data.categories}
      workers={data.workers}
      isOwner={isOwner}
    />
  )
}
