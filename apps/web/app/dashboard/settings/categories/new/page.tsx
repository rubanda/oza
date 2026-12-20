import { SettingsCategoryForm } from "@/components/settings-category-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function NewCategoryPage() {
  const { isOwner } = await requireCarWashSession()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings/categories" label="Vehicle categories" />
      <PageHeader
        label="Settings"
        title="Add category"
        description="Set the wash price, owner cut, and worker share."
      />
      <SettingsCategoryForm isOwner={isOwner} />
    </div>
  )
}
