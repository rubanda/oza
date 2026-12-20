"use client"

import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { authClient } from "@/lib/auth-client"

export function SignOutButton() {
  const router = useRouter()

  return (
    <Button
      type="button"
      variant="ghost"
      className="min-h-12 px-3"
      onClick={async () => {
        await authClient.signOut()
        router.push("/login")
        router.refresh()
      }}
    >
      Sign out
    </Button>
  )
}
