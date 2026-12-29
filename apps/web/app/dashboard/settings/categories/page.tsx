import { getSettingsData } from "@/actions/settings"
import { SettingsCategoriesBrowser } from "@/components/settings-categories-browser"
import { PageHeader } from "@/components/site-format"
import {
  SettingsBack,
  SettingsLinkRow,
  SettingsSection,
} from "@/components/settings-ui"
import { DEFAULT_SIMONIZE_PRICING } from "@/lib/constants"
import { formatRwf } from "@/lib/money"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsCategoriesPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings" label="Settings" />
      <PageHeader
        label="Company"
        title="Wash services"
        description="Vehicles, prices, and cuts used when logging a wash."
      />
      <SettingsSection title="Add-ons">
        <SettingsLinkRow
          href="/dashboard/settings/categories/simonize"
          title="Simonize add-on"
          detail={formatRwf(
            data.carWash?.simonizePrice ?? DEFAULT_SIMONIZE_PRICING.simonizePrice
          )}
        />
      </SettingsSection>
      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
          Vehicles ({data.categories.length})
        </h2>
        <SettingsCategoriesBrowser
          categories={data.categories}
          isOwner={isOwner}
        />
      </section>
    </div>
  )
}
