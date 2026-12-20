import { redirect } from "next/navigation"

import { OnboardingForm } from "@/components/onboarding-form"
import { requireSession } from "@/lib/session"

export default async function OnboardingPage() {
  const session = await requireSession()
  if (session.user.carWashId) redirect("/dashboard/new")

  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <OnboardingForm />
    </main>
  )
}
