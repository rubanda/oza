import { getSettingsData } from "@/actions/settings"
import { PageHeader } from "@/components/site-format"
import {
  SettingsBack,
  SettingsGroup,
  SettingsLinkRow,
} from "@/components/settings-ui"
import { formatRwf } from "@/lib/money"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsCategoriesPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings" label="Settings" />
      <PageHeader
        label="Settings"
        title="Wash services"
        description="Vehicle types, prices, and cuts used when logging a wash."
      />
      <SettingsGroup>
        {data.categories.map((category) => (
          <SettingsLinkRow
            key={category.id}
            href={`/dashboard/settings/categories/${category.id}`}
            title={category.name}
            detail={formatRwf(category.basePrice)}
          />
        ))}
        {isOwner ? (
          <SettingsLinkRow
            href="/dashboard/settings/categories/new"
            title="Add category"
          />
        ) : null}
      </SettingsGroup>
      {data.categories.length === 0 && !isOwner ? (
        <p className="text-sm text-muted-foreground">No categories yet.</p>
      ) : null}
    </div>
  )
}
