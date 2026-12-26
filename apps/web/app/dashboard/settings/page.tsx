import { PageHeader } from "@/components/site-format"
import { SettingsGroup, SettingsLinkRow } from "@/components/settings-ui"
import { getSettingsData } from "@/actions/settings"
import {
  parseEnabledPaymentMethods,
  paymentMethodLabel,
} from "@/lib/payment-methods"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  if (!data.carWash) {
    return <p>Car wash not found.</p>
  }

  const activeWorkers = data.workers.filter((worker) => worker.isActive).length
  const enabledPaymentMethods = parseEnabledPaymentMethods(
    data.carWash.enabledPaymentMethods
  )

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        label="Car wash"
        title="Settings"
        description={
          isOwner
            ? "Update the car wash, wash services, payments, and workers."
            : "Only the owner can edit these settings."
        }
      />

      <SettingsGroup>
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
        <SettingsLinkRow
          href="/dashboard/settings/car-wash"
          title="Car wash"
          detail={data.carWash.name}
        />
      </SettingsGroup>

      <SettingsGroup>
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
      </SettingsGroup>
    </div>
  )
}
