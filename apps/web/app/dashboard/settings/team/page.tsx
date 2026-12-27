import { getTeamData } from "@/actions/team"
import { PageHeader } from "@/components/site-format"
import {
  SettingsBack,
  SettingsGroup,
  SettingsLinkRow,
} from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"
import { teamRoleLabel } from "@/lib/team"

export default async function SettingsTeamPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getTeamData()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings" label="Settings" />
      <PageHeader
        label="Company"
        title="Team"
        description="People who can sign in and work in this car wash."
      />
      <SettingsGroup>
        {data.members.map((member) => (
          <SettingsLinkRow
            key={member.id}
            href={
              member.role === "OWNER"
                ? member.id === data.currentUserId
                  ? "/dashboard/profile"
                  : `/dashboard/settings/team/${member.id}`
                : `/dashboard/settings/team/${member.id}`
            }
            title={member.name}
            detail={
              member.isActive
                ? `${teamRoleLabel(member.role)} · ${member.email}`
                : `Inactive · ${teamRoleLabel(member.role)} · ${member.email}`
            }
          />
        ))}
        {isOwner ? (
          <SettingsLinkRow
            href="/dashboard/settings/team/new"
            title="Add team member"
          />
        ) : null}
      </SettingsGroup>
      {data.members.length === 0 ? (
        <p className="text-sm text-muted-foreground">No team members yet.</p>
      ) : null}
    </div>
  )
}
