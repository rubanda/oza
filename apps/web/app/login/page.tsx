import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth-form"
import { AuthShell } from "@/components/auth-shell"
import { getSession, postAuthPath } from "@/lib/session"

export default async function LoginPage() {
  const session = await getSession()
  if (session?.user) redirect(postAuthPath(session.user))

  return (
    <AuthShell>
      <AuthForm mode="login" />
    </AuthShell>
  )
}
