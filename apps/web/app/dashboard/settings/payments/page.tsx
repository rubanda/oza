import { getSettingsData } from "@/actions/settings"
import { SettingsPaymentMethodsForm } from "@/components/settings-payment-methods-form"
import { PageHeader } from "@/components/site-format"
import { SettingsBack } from "@/components/settings-ui"
import { parseEnabledPaymentMethods } from "@/lib/payment-methods"
import { requireCarWashSession } from "@/lib/session"

export default async function SettingsPaymentsPage() {
  const { isOwner } = await requireCarWashSession()
  const data = await getSettingsData()

  if (!data.carWash) {
    return <p>Car wash not found.</p>
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <SettingsBack href="/dashboard/settings" label="Settings" />
      <PageHeader
        label="Settings"
        title="Payment methods"
        description="Choose which payment methods operators can record."
      />
      <SettingsPaymentMethodsForm
        enabledMethods={parseEnabledPaymentMethods(
          data.carWash.enabledPaymentMethods
        )}
        isOwner={isOwner}
      />
    </div>
  )
}
