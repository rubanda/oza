import { redirect } from "next/navigation"

import { AuthShell } from "@/components/auth-shell"
import { ResetPasswordForm } from "@/components/reset-password-form"
import { getSession, postAuthPath } from "@/lib/session"

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>
}) {
  const session = await getSession()
  if (session?.user) redirect(postAuthPath(session.user))

  const params = await searchParams
  const token = typeof params.token === "string" ? params.token : null
  const invalidToken = params.error === "INVALID_TOKEN" || !token

  return (
    <AuthShell>
      <ResetPasswordForm token={token} invalidToken={invalidToken} />
    </AuthShell>
  )
}
