import { redirect } from "next/navigation"

import { AuthShell } from "@/components/auth-shell"
import { OnboardingForm } from "@/components/onboarding-form"
import { requireSession } from "@/lib/session"

export default async function OnboardingPage() {
  const session = await requireSession()
  if (session.user.carWashId) redirect("/dashboard/new")

  return (
    <AuthShell>
      <OnboardingForm />
    </AuthShell>
  )
}
