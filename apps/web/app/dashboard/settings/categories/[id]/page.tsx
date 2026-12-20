import { notFound } from "next/navigation"

import { getSettingsData } from "@/actions/settings"
import { SettingsCategoryForm } from "@/components/settings-category-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function EditCategoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { isOwner } = await requireCarWashSession()
  const { id } = await params
  const data = await getSettingsData()
  const category = data.categories.find((item) => item.id === id)

  if (!category) notFound()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings/categories" label="Vehicle categories" />
      <PageHeader
        label="Settings"
        title={category.name}
        description="Update the wash price, owner cut, and worker share."
      />
      <SettingsCategoryForm category={category} isOwner={isOwner} />
    </div>
  )
}
