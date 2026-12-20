import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { ThemePreference } from "@/components/theme-toggle"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsAppearancePage() {
  await requireCarWashSession()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings" label="Settings" />
      <PageHeader
        label="Settings"
        title="Appearance"
        description="Use light mode, dark mode, or follow this device."
      />
      <ThemePreference />
    </div>
  )
}
