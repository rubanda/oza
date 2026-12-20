"use client"

import { useRouter } from "next/navigation"

import { authClient } from "@/lib/auth-client"

export function SignOutButton() {
  const router = useRouter()

  return (
    <button
      type="button"
      className="inline-flex min-h-12 items-center bg-primary px-3 text-sm font-medium text-primary-foreground"
      onClick={async () => {
        await authClient.signOut()
        router.push("/login")
        router.refresh()
      }}
    >
      Sign out
    </button>
  )
}
