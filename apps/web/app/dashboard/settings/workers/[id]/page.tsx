import { notFound } from "next/navigation"

import { getSettingsData } from "@/actions/settings"
import { SettingsWorkerForm } from "@/components/settings-worker-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function EditWorkerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { isOwner } = await requireCarWashSession()
  const { id } = await params
  const data = await getSettingsData()
  const worker = data.workers.find((item) => item.id === id)

  if (!worker) notFound()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings/workers" label="Workers" />
      <PageHeader
        label="Company"
        title={worker.name}
        description="Update details, commission, and active status."
      />
      <SettingsWorkerForm
        worker={worker}
        isOwner={isOwner}
        existingNames={data.workers.map((item) => item.name)}
      />
    </div>
  )
}
