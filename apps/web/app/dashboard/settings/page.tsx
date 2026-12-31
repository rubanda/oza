import { getSettingsData } from "@/actions/settings"
import { getTeamData } from "@/actions/team"
import { SettingsLinkRow, SettingsSection } from "@/components/settings-ui"
import { PageHeader } from "@/components/site-format"
import { SETTLEMENT_LABELS, SETTLEMENT_PERIOD_LABELS } from "@/lib/constants"
import {
  parseEnabledPaymentMethods,
  paymentMethodLabel,
} from "@/lib/payment-methods"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsPage() {
  const { isOwner } = await requireCarWashSession()
  const [data, team] = await Promise.all([getSettingsData(), getTeamData()])

  if (!data.carWash) {
    return <p>Car wash not found.</p>
  }

  const activeWorkers = data.workers.filter((worker) => worker.isActive).length
  const activeTeam = team.members.filter((member) => member.isActive).length
  const enabledPaymentMethods = parseEnabledPaymentMethods(
    data.carWash.enabledPaymentMethods
  )

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        label="Settings"
        title="Settings"
        description={
          isOwner
            ? "Update your profile and this car wash company."
            : "Update your profile. Only the owner can edit company settings."
        }
      />

      <SettingsSection title="Profile settings">
        <SettingsLinkRow
          href="/dashboard/profile"
          title="Profile"
          detail="Name, photo, password"
        />
        <SettingsLinkRow
          href="/dashboard/settings/appearance"
          title="Appearance"
          detail="Theme"
        />
      </SettingsSection>

      <SettingsSection title="Company settings">
        <SettingsLinkRow
          href="/dashboard/settings/car-wash"
          title="Car wash"
          detail={`${data.carWash.name} · ${SETTLEMENT_LABELS[data.carWash.defaultSettlementMode]} · ${SETTLEMENT_PERIOD_LABELS[data.carWash.settlementPeriod]}`}
        />
        <SettingsLinkRow
          href="/dashboard/settings/categories"
          title="Wash services"
          detail={`${data.categories.length} vehicle types`}
        />
        <SettingsLinkRow
          href="/dashboard/settings/payments"
          title="Payment methods"
          detail={enabledPaymentMethods
            .map((method) => paymentMethodLabel(method))
            .join(", ")}
        />
        <SettingsLinkRow
          href="/dashboard/settings/workers"
          title="Workers"
          detail={`${activeWorkers}`}
        />
        <SettingsLinkRow
          href="/dashboard/settings/team"
          title="Team"
          detail={`${activeTeam}`}
        />
      </SettingsSection>
    </div>
  )
}
