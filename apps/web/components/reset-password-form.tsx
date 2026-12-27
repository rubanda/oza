"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"

import { OzaLogo } from "@/components/oza-logo"
import { Rule, SectionLabel } from "@/components/site-format"
import { Card, Label, PasswordInput } from "@/components/ui/field"
import { authClient } from "@/lib/auth-client"
import {
  hasFieldErrors,
  validateResetPasswordFields,
  type FieldErrors,
} from "@/lib/auth-validation"

export function ResetPasswordForm({
  token,
  invalidToken = false,
}: {
  token: string | null
  invalidToken?: boolean
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(
    invalidToken || !token
      ? "This reset link is invalid or has expired. Request a new one."
      : null
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pending, setPending] = useState(false)
  const canReset = Boolean(token) && !invalidToken

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !token) return

    const formData = new FormData(event.currentTarget)
    const password = String(formData.get("password") ?? "")
    const confirmPassword = String(formData.get("confirmPassword") ?? "")
    const nextErrors = validateResetPasswordFields({
      password,
      confirmPassword,
    })
    setFieldErrors(nextErrors)
    setError(null)
    if (hasFieldErrors(nextErrors)) return

    setPending(true)
    const result = await authClient.resetPassword({
      newPassword: password,
      token,
    })

    if (result.error) {
      setPending(false)
      setError("This reset link is invalid or has expired. Request a new one.")
      return
    }

    toast.success("Password updated", {
      description: "Sign in with your new password.",
    })
    router.push("/login")
  }

  return (
    <Card className="w-full max-w-md p-6">
      <Link href="/" aria-label="Oza home" className="inline-flex">
        <OzaLogo priority className="h-8" />
      </Link>
      <div className="mt-6">
        <SectionLabel>Account</SectionLabel>
        <h1 className="mt-3 text-2xl font-medium tracking-tight">
          Reset password
        </h1>
        <Rule />
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        Choose a new password with at least 8 characters.
      </p>

      {canReset ? (
        <form
          noValidate
          onSubmit={onSubmit}
          className="mt-6 flex flex-col gap-4"
          aria-busy={pending}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">New password</Label>
            <PasswordInput
              id="password"
              name="password"
              required
              autoComplete="new-password"
              enterKeyHint="next"
              disabled={pending}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? "password-error" : undefined
              }
            />
            {fieldErrors.password ? (
              <p id="password-error" className="text-sm" role="alert">
                {fieldErrors.password}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <PasswordInput
              id="confirmPassword"
              name="confirmPassword"
              required
              autoComplete="new-password"
              enterKeyHint="go"
              disabled={pending}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword
                  ? "confirm-password-error"
                  : undefined
              }
            />
            {fieldErrors.confirmPassword ? (
              <p id="confirm-password-error" className="text-sm" role="alert">
                {fieldErrors.confirmPassword}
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
              {pending ? "Saving password..." : "Save password"}
            </span>
          </Button>
        </form>
      ) : (
        <p className="mt-6 text-sm" role="alert">
          {error}
        </p>
      )}

      <p className="mt-4 text-sm text-muted-foreground">
        Need a new link?{" "}
        <Link
          href="/forgot-password"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Request another reset
        </Link>
      </p>
    </Card>
  )
}
