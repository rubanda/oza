import { redirect } from "next/navigation"

import { AuthShell } from "@/components/auth-shell"
import { SignOutButton } from "@/components/sign-out-button"
import { OzaLogo } from "@/components/oza-logo"
import { Rule, SectionLabel } from "@/components/site-format"
import { Card } from "@/components/ui/field"
import { getSession, postAuthPath } from "@/lib/session"
import { isUserActive } from "@/lib/team"

export default async function NoAccessPage() {
  const session = await getSession()
  if (!session?.user) redirect("/login")
  if (isUserActive(session.user)) redirect(postAuthPath(session.user))

  return (
    <AuthShell>
      <Card className="w-full max-w-md p-6">
        <OzaLogo priority className="h-8" />
        <div className="mt-6">
          <SectionLabel>Account</SectionLabel>
          <h1 className="mt-3 text-2xl font-medium tracking-tight">
            Access removed
          </h1>
          <Rule />
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          This login is no longer active for the car wash. Ask the owner to
          restore access, or sign in with another account.
        </p>
        <div className="mt-6">
          <SignOutButton />
        </div>
      </Card>
    </AuthShell>
  )
}
