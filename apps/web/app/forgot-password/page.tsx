import { redirect } from "next/navigation"

import { AuthShell } from "@/components/auth-shell"
import { ForgotPasswordForm } from "@/components/forgot-password-form"
import { getSession, postAuthPath } from "@/lib/session"

export default async function ForgotPasswordPage() {
  const session = await getSession()
  if (session?.user) redirect(postAuthPath(session.user))

  return (
    <AuthShell>
      <ForgotPasswordForm />
    </AuthShell>
  )
}
