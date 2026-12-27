import { redirect } from "next/navigation"

import { SettingsTeamForm } from "@/components/settings-team-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function NewTeamMemberPage() {
  const { isOwner } = await requireCarWashSession()
  if (!isOwner) redirect("/dashboard/settings/team")

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings/team" label="Team" />
      <PageHeader
        label="Company"
        title="Add team member"
        description="Create a login so this person can work in the car wash."
      />
      <SettingsTeamForm isOwner={isOwner} />
    </div>
  )
}
