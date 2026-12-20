import { redirect } from "next/navigation"

import { OnboardingForm } from "@/components/onboarding-form"
import { ThemeToggle } from "@/components/theme-toggle"
import { requireSession } from "@/lib/session"

export default async function OnboardingPage() {
  const session = await requireSession()
  if (session.user.carWashId) redirect("/dashboard/new")

  return (
    <main className="relative flex min-h-svh items-center justify-center p-4">
      <div className="absolute top-3 right-3">
        <ThemeToggle />
      </div>
      <OnboardingForm />
    </main>
  )
}
