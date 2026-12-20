import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export async function getSession() {
  return auth.api.getSession({
    headers: await headers(),
  })
}

export function postAuthPath(user: { carWashId?: string | null }) {
  return user.carWashId ? "/dashboard/new" : "/onboarding"
}

export async function requireSession() {
  const session = await getSession()
  if (!session?.user) {
    redirect("/login")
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
