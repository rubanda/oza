"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { OzaLogo } from "@/components/oza-logo"
import { Rule, SectionLabel } from "@/components/site-format"
import { Card, Input, Label, PasswordInput } from "@/components/ui/field"
import { authClient } from "@/lib/auth-client"
import {
  hasFieldErrors,
  validateLoginFields,
  validateSignupFields,
  type FieldErrors,
} from "@/lib/auth-validation"
import { PILOT_OWNER_EMAIL, PILOT_OWNER_PASSWORD } from "@/lib/pilot-login"

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-sm text-foreground" role="alert">
      {message}
    </p>
  )
}

export function AuthForm({
  mode,
  showPilotLogin = false,
}: {
  mode: "login" | "signup"
  showPilotLogin?: boolean
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pending, setPending] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  useEffect(() => {
    router.prefetch(mode === "signup" ? "/onboarding" : "/dashboard/new")
  }, [mode, router])

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const formData = new FormData(event.currentTarget)
    const nextEmail = String(formData.get("email") ?? "")
    const nextPassword = String(formData.get("password") ?? "")
    const name = String(formData.get("name") ?? "")
    const nextErrors =
      mode === "login"
        ? validateLoginFields({ email: nextEmail, password: nextPassword })
        : validateSignupFields({
            name,
            email: nextEmail,
            password: nextPassword,
          })

    setFieldErrors(nextErrors)
    setError(null)
    if (hasFieldErrors(nextErrors)) return

    setPending(true)

    const result =
      mode === "login"
        ? await authClient.signIn.email({
            email: nextEmail,
            password: nextPassword,
          })
        : await authClient.signUp.email({
            email: nextEmail,
            password: nextPassword,
            name,
          })

    if (result.error) {
      setPending(false)
      setError(
        mode === "login"
          ? "Invalid email or password."
          : (result.error.message ?? "Could not continue. Try again.")
      )
      return
    }

    router.push(mode === "signup" ? "/onboarding" : "/dashboard/new")
  }

  const submitLabel = pending
    ? mode === "login"
      ? "Signing in..."
      : "Creating account..."
    : mode === "login"
      ? "Sign in"
      : "Create account"

  return (
    <Card className="w-full max-w-md p-6">
      <Link href="/" aria-label="Oza home" className="inline-flex">
        <OzaLogo priority className="h-8" />
      </Link>
      <div className="mt-6">
        <SectionLabel>
          {mode === "login" ? "Account" : "Get started"}
        </SectionLabel>
        <h1 className="mt-3 text-2xl font-medium tracking-tight">
          {mode === "login" ? "Sign in" : "Create your car wash account"}
        </h1>
        <Rule />
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        {mode === "login"
          ? "Log washes, track the queue, and close the day."
          : "Start with an owner account. You can add a team and workers next."}
      </p>

      {mode === "login" && showPilotLogin ? (
        <div className="mt-4 border border-border bg-secondary px-3 py-3 text-sm">
          <p className="font-medium">Local pilot login</p>
          <p className="mt-1 text-muted-foreground">
            Email: {PILOT_OWNER_EMAIL}
          </p>
          <p className="text-muted-foreground">
            Password: {PILOT_OWNER_PASSWORD}
          </p>
          <button
            type="button"
            className="mt-3 inline-flex min-h-12 items-center text-sm font-medium underline-offset-4 hover:underline"
            onClick={() => {
              setEmail(PILOT_OWNER_EMAIL)
              setPassword(PILOT_OWNER_PASSWORD)
            }}
          >
            Fill demo credentials
          </button>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={onSubmit}
        className="mt-6 flex flex-col gap-4"
        aria-busy={pending}
      >
        {mode === "signup" ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Your name</Label>
            <Input
              id="name"
              name="name"
              required
              autoComplete="name"
              enterKeyHint="next"
              disabled={pending}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? "name-error" : undefined}
            />
            <FieldError id="name-error" message={fieldErrors.name} />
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
            disabled={pending}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
          />
          <FieldError id="email-error" message={fieldErrors.email} />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password">Password</Label>
            {mode === "login" ? (
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            ) : null}
          </div>
          <PasswordInput
            id="password"
            name="password"
            required
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            enterKeyHint="go"
            disabled={pending}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "password-error" : undefined
            }
          />
          <FieldError id="password-error" message={fieldErrors.password} />
        </div>
        {error ? (
          <p className="text-sm text-foreground" role="alert">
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
            {submitLabel}
            {pending ? null : <span aria-hidden="true">›</span>}
          </span>
        </Button>
      </form>

      <p className="mt-4 text-sm text-muted-foreground">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link
              href="/signup"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </>
        )}
      </p>
    </Card>
  )
}
