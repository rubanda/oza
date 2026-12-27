import { cache } from "react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { isUserActive } from "@/lib/team"

export const getSession = cache(async () => {
  return auth.api.getSession({
    headers: await headers(),
  })
})

export function postAuthPath(user: {
  carWashId?: string | null
  isActive?: boolean | null
}) {
  if (!isUserActive(user)) return "/no-access"
  return user.carWashId ? "/dashboard/new" : "/onboarding"
}

export async function requireSession() {
  const session = await getSession()
  if (!session?.user) {
    redirect("/login")
  }
  if (!isUserActive(session.user)) {
    redirect("/no-access")
  }
  return session
}

export async function requireCarWashSession() {
  const session = await requireSession()
  if (!session.user.carWashId) {
    redirect("/onboarding")
  }

  return {
    session,
    user: session.user,
    carWashId: session.user.carWashId,
    isOwner: session.user.role === "OWNER",
  }
}

export async function requireOwnerSession() {
  const ctx = await requireCarWashSession()
  if (!ctx.isOwner) {
    redirect("/dashboard/new")
  }
  return ctx
}
