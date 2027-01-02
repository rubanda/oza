import { getSettingsData } from "@/actions/settings"
import { SettingsCarWashForm } from "@/components/settings-car-wash-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsCarWashPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  if (!data.carWash) {
    return <p>Car wash not found.</p>
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings" label="Settings" />
      <PageHeader
        label="Company"
        title="Car wash"
        description="Name, location, who collects payment, settlement period, and credit rules."
      />
      <SettingsCarWashForm carWash={data.carWash} isOwner={isOwner} />
    </div>
  )
}
