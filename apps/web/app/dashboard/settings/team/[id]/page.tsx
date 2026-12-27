import { notFound } from "next/navigation"

import { getTeamData } from "@/actions/team"
import { SettingsTeamForm } from "@/components/settings-team-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function EditTeamMemberPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { isOwner } = await requireCarWashSession()
  const { id } = await params
  const data = await getTeamData()
  const member = data.members.find((item) => item.id === id)

  if (!member) notFound()

  const isSelf = member.id === data.currentUserId

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings/team" label="Team" />
      <PageHeader
        label="Company"
        title={member.name}
        description={
          isSelf
            ? "Update your own name and password from Profile."
            : "Update this person's role or remove their access."
        }
      />
      <SettingsTeamForm
        member={{
          id: member.id,
          name: member.name,
          email: member.email,
          role: member.role,
          isActive: member.isActive,
        }}
        isOwner={isOwner}
        isSelf={isSelf}
      />
    </div>
  )
}
