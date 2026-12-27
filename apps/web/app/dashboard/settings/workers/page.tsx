import { getSettingsData } from "@/actions/settings"
import { PageHeader } from "@/components/site-format"
import {
  SettingsBack,
  SettingsGroup,
  SettingsLinkRow,
} from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsWorkersPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings" label="Settings" />
      <PageHeader
        label="Company"
        title="Workers"
        description="Wash crew who earn from jobs. They do not sign in."
      />
      <SettingsGroup>
        {data.workers.map((worker) => (
          <SettingsLinkRow
            key={worker.id}
            href={`/dashboard/settings/workers/${worker.id}`}
            title={worker.name}
            detail={worker.isActive ? "Active" : "Inactive"}
          />
        ))}
        {isOwner ? (
          <SettingsLinkRow
            href="/dashboard/settings/workers/new"
            title="Add worker"
          />
        ) : null}
      </SettingsGroup>
      {data.workers.length === 0 && !isOwner ? (
        <p className="text-sm text-muted-foreground">No workers yet.</p>
      ) : null}
    </div>
  )
}
