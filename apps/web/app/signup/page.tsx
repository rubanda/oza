import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth-form"
import { ThemeToggle } from "@/components/theme-toggle"
import { getSession, postAuthPath } from "@/lib/session"

export default async function SignupPage() {
  const session = await getSession()
  if (session?.user) redirect(postAuthPath(session.user))

  return (
    <main className="relative flex min-h-svh items-center justify-center p-4">
      <div className="absolute top-3 right-3">
        <ThemeToggle />
      </div>
      <AuthForm mode="signup" />
    </main>
  )
}
