import { ProfileForm } from "@/components/profile-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { requireCarWashSession } from "@/lib/session"

export default async function ProfilePage() {
  const { user } = await requireCarWashSession()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings" label="Settings" />
      <PageHeader
        label="Account"
        title="Profile"
        description="Update your name, photo, and password."
      />
      <ProfileForm
        name={user.name}
        email={user.email}
        image={user.image ?? null}
      />
    </div>
  )
}
