import { getSettingsData } from "@/actions/settings"
import { SettingsWorkerForm } from "@/components/settings-worker-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function NewWorkerPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings/workers" label="Workers" />
      <PageHeader
        label="Company"
        title="Add worker"
        description="Name, phone, and how this person is paid."
      />
      <SettingsWorkerForm
        isOwner={isOwner}
        existingNames={data.workers.map((worker) => worker.name)}
      />
    </div>
  )
}
