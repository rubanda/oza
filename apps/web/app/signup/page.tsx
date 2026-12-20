import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth-form"
import { getSession, postAuthPath } from "@/lib/session"

export default async function SignupPage() {
  const session = await getSession()
  if (session?.user) redirect(postAuthPath(session.user))

  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <AuthForm mode="signup" />
    </main>
  )
}
