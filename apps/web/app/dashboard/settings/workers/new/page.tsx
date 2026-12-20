import { SettingsWorkerForm } from "@/components/settings-worker-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function NewWorkerPage() {
  const { isOwner } = await requireCarWashSession()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings/workers" label="Workers" />
      <PageHeader
        label="Settings"
        title="Add worker"
        description="Name, phone, and how this person is paid."
      />
      <SettingsWorkerForm isOwner={isOwner} />
    </div>
  )
}
