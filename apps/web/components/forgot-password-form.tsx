"use client"

import { useState } from "react"
import Link from "next/link"
import { LoaderCircle } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { OzaLogo } from "@/components/oza-logo"
import { Rule, SectionLabel } from "@/components/site-format"
import { Card, Input, Label } from "@/components/ui/field"
import { authClient } from "@/lib/auth-client"
import {
  hasFieldErrors,
  validateForgotPasswordFields,
  type FieldErrors,
} from "@/lib/auth-validation"
import { PASSWORD_RESET_REQUEST_MESSAGE } from "@/lib/auth-copy"

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const formData = new FormData(event.currentTarget)
    const email = String(formData.get("email") ?? "")
    const nextErrors = validateForgotPasswordFields({ email })
    setFieldErrors(nextErrors)
    setError(null)
    if (hasFieldErrors(nextErrors)) return

    setPending(true)
    const result = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: "/reset-password",
    })
    setPending(false)

    if (result.error) {
      setError("Could not send a reset link. Try again.")
      return
    }

    setSent(true)
  }

  return (
    <Card className="w-full max-w-md p-6">
      <Link href="/" aria-label="Oza home" className="inline-flex">
        <OzaLogo priority className="h-8" />
      </Link>
      <div className="mt-6">
        <SectionLabel>Account</SectionLabel>
        <h1 className="mt-3 text-2xl font-medium tracking-tight">
          Forgot password
        </h1>
        <Rule />
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        Enter the email for your Oza account. If it is registered, we will send
        a reset link.
      </p>

      {sent ? (
        <p className="mt-6 text-sm leading-6" role="status">
          {PASSWORD_RESET_REQUEST_MESSAGE}
        </p>
      ) : (
        <form
          noValidate
          onSubmit={onSubmit}
          className="mt-6 flex flex-col gap-4"
          aria-busy={pending}
        >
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
              enterKeyHint="go"
              disabled={pending}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
            />
            {fieldErrors.email ? (
              <p id="email-error" className="text-sm" role="alert">
                {fieldErrors.email}
              </p>
            ) : null}
          </div>
          {error ? (
            <p className="text-sm" role="alert">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            className="min-h-12 w-full"
            disabled={pending}
            aria-busy={pending}
          >
            <span className="inline-flex items-center justify-center gap-2">
              {pending ? (
                <LoaderCircle
                  className="size-4 shrink-0 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              {pending ? "Sending link..." : "Send reset link"}
            </span>
          </Button>
        </form>
      )}

      <p className="mt-4 text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link
          href="/login"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </Card>
  )
}
