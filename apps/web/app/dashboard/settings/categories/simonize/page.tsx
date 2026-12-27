import { getSettingsData } from "@/actions/settings"
import { SettingsSimonizeForm } from "@/components/settings-simonize-form"
import { SettingsBack } from "@/components/settings-ui"
import { PageHeader } from "@/components/site-format"
import { DEFAULT_SIMONIZE_PRICING } from "@/lib/constants"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsSimonizePage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  if (!data.carWash) {
    return <p>Car wash not found.</p>
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings/categories" label="Wash services" />
      <PageHeader
        label="Add-ons"
        title="Simonize add-on"
        description="Default price and split added when Simonize is selected on eligible vehicles."
      />
      <SettingsSimonizeForm
        pricing={{
          simonizePrice:
            data.carWash.simonizePrice ?? DEFAULT_SIMONIZE_PRICING.simonizePrice,
          simonizeOwnerCut:
            data.carWash.simonizeOwnerCut ??
            DEFAULT_SIMONIZE_PRICING.simonizeOwnerCut,
          simonizeWorkerShare:
            data.carWash.simonizeWorkerShare ??
            DEFAULT_SIMONIZE_PRICING.simonizeWorkerShare,
        }}
        isOwner={isOwner}
      />
    </div>
  )
}
