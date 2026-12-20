"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { OzaLogo } from "@/components/oza-logo"
import { Rule, SectionLabel } from "@/components/site-format"
import { Card, Input, Label } from "@/components/ui/field"
import { authClient } from "@/lib/auth-client"

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(formData: FormData) {
    setPending(true)
    setError(null)

    const email = String(formData.get("email") ?? "")
    const password = String(formData.get("password") ?? "")
    const name = String(formData.get("name") ?? "")

    const result =
      mode === "login"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name })

    setPending(false)

    if (result.error) {
      setError(result.error.message ?? "Could not continue. Try again.")
      return
    }

    router.push(mode === "signup" ? "/onboarding" : "/dashboard/new")
    router.refresh()
  }

  return (
    <Card className="w-full max-w-md p-6">
      <Link href="/" aria-label="Oza home" className="inline-flex">
        <OzaLogo priority className="h-8" />
      </Link>
      <div className="mt-6">
        <SectionLabel>{mode === "login" ? "Account" : "Get started"}</SectionLabel>
        <h1 className="mt-3 text-2xl font-medium tracking-tight">
          {mode === "login" ? "Sign in" : "Create your car wash account"}
        </h1>
        <Rule />
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        {mode === "login"
          ? "Log washes, track the queue, and close the day."
          : "Start with an owner account. You can add workers next."}
      </p>

      {mode === "login" ? (
        <div className="mt-4 border border-border bg-secondary px-3 py-3 text-sm">
          <p className="font-medium">Pilot owner login</p>
          <p className="mt-1 text-muted-foreground">
            Email: owner@oza.rw
            <br />
            Password: OzaPilot2026!
          </p>
        </div>
      ) : null}

      <form action={onSubmit} className="mt-6 flex flex-col gap-4">
        {mode === "signup" ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Your name</Label>
            <Input
              id="name"
              name="name"
              required
              autoComplete="name"
              enterKeyHint="next"
            />
          </div>
        ) : null}
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            defaultValue={mode === "login" ? "owner@oza.rw" : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            enterKeyHint="go"
            defaultValue={mode === "login" ? "OzaPilot2026!" : undefined}
          />
        </div>
        {error ? (
          <p className="text-sm text-foreground" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="min-h-12 w-full" disabled={pending}>
          {pending
            ? "Please wait..."
            : mode === "login"
              ? "Sign in"
              : "Create account"}
          <span aria-hidden="true" className="ml-1">
            ›
          </span>
        </Button>
      </form>

      <p className="mt-4 text-sm text-muted-foreground">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link href="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
              Sign in
            </Link>
          </>
        )}
      </p>
    </Card>
  )
}
