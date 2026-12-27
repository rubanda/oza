import { getSettingsData } from "@/actions/settings"
import { PageHeader } from "@/components/site-format"
import {
  SettingsBack,
  SettingsGroup,
  SettingsLinkRow,
  SettingsSection,
} from "@/components/settings-ui"
import { DEFAULT_SIMONIZE_PRICING } from "@/lib/constants"
import { formatAmount, formatRwf } from "@/lib/money"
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
      <SettingsSection title="Vehicles">
        <SettingsGroup>
          {data.categories.map((category) => (
            <SettingsLinkRow
              key={category.id}
              href={`/dashboard/settings/categories/${category.id}`}
              title={category.name}
              detail={`Clean ${formatAmount(category.cleaningPrice)} · Wash ${formatAmount(category.basePrice)}${category.allowsSimonize ? "" : " · No Simonize"}`}
            />
          ))}
          {isOwner ? (
            <SettingsLinkRow
              href="/dashboard/settings/categories/new"
              title="Add category"
            />
          ) : null}
        </SettingsGroup>
      </SettingsSection>
      <SettingsSection title="Add-ons">
        <SettingsLinkRow
          href="/dashboard/settings/categories/simonize"
          title="Simonize add-on"
          detail={formatRwf(
            data.carWash?.simonizePrice ?? DEFAULT_SIMONIZE_PRICING.simonizePrice
          )}
        />
      </SettingsSection>
      {data.categories.length === 0 && !isOwner ? (
        <p className="text-sm text-muted-foreground">No categories yet.</p>
      ) : null}
    </div>
  )
}
