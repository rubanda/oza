import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { db } from "@/db"
import { user, verification } from "@/db/schema"
import { auth } from "@/lib/auth"
import { clearEmailOutbox, getEmailOutbox } from "@/lib/email"

const email = `reset-${Date.now()}@oza.test`
const password = "ValidPass1"
const nextPassword = "NextPass12"

async function cleanup() {
  const existing = await db.query.user.findFirst({
    where: eq(user.email, email),
  })
  if (existing) {
    await db.delete(user).where(eq(user.id, existing.id))
  }
}

describe("password policy and reset", () => {
  beforeAll(async () => {
    await cleanup()
    clearEmailOutbox()
    await auth.api.signUpEmail({
      body: {
        name: "Reset Tester",
        email,
        password,
      },
    })
  })

  afterAll(async () => {
    await cleanup()
  })

  it("rejects signup passwords shorter than 8 characters", async () => {
    await expect(
      auth.api.signUpEmail({
        body: {
          name: "Short Password",
          email: `short-${Date.now()}@oza.test`,
          password: "1234567",
        },
      })
    ).rejects.toThrow()
  })

  it("rejects short login passwords without confirming the account exists", async () => {
    await expect(
      auth.api.signInEmail({
        body: {
          email,
          password: "1234567",
        },
      })
    ).rejects.toMatchObject({
      message: "Invalid email or password",
    })
  })

  it("does not reveal whether a reset email exists", async () => {
    clearEmailOutbox()
    const missing = await auth.api.requestPasswordReset({
      body: {
        email: "missing-user@oza.test",
        redirectTo: "/reset-password",
      },
    })
    const existing = await auth.api.requestPasswordReset({
      body: {
        email,
        redirectTo: "/reset-password",
      },
    })

    expect(missing).toEqual(existing)
    expect(getEmailOutbox()).toHaveLength(1)
    expect(getEmailOutbox()[0]?.to).toBe(email)
  })

  it("stores hashed reset tokens and rejects invalid tokens", async () => {
    const token = new URL(
      getEmailOutbox()[0]?.text.split("\n")[1] ?? "http://localhost"
    ).searchParams.get("token")
    expect(token).toBeTruthy()

    const rows = await db.select().from(verification)
    expect(rows.some((row) => row.identifier.includes(token!))).toBe(false)

    await expect(
      auth.api.resetPassword({
        body: {
          newPassword: nextPassword,
          token: "not-a-real-token",
        },
      })
    ).rejects.toThrow()
  })

  it("rejects expired reset tokens", async () => {
    clearEmailOutbox()
    await auth.api.requestPasswordReset({
      body: { email, redirectTo: "/reset-password" },
    })
    const token = new URL(
      getEmailOutbox()[0]?.text.split("\n")[1] ?? "http://localhost"
    ).searchParams.get("token")
    expect(token).toBeTruthy()

    await db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 60_000) })

    await expect(
      auth.api.resetPassword({
        body: {
          newPassword: nextPassword,
          token: token!,
        },
      })
    ).rejects.toThrow()
  })

  it("resets the password once and rejects reuse of the same token", async () => {
    clearEmailOutbox()
    await auth.api.requestPasswordReset({
      body: { email, redirectTo: "/reset-password" },
    })
    const token = new URL(
      getEmailOutbox()[0]?.text.split("\n")[1] ?? "http://localhost"
    ).searchParams.get("token")
    expect(token).toBeTruthy()

    await expect(
      auth.api.resetPassword({
        body: {
          newPassword: "short",
          token: token!,
        },
      })
    ).rejects.toThrow()

    const reset = await auth.api.resetPassword({
      body: {
        newPassword: nextPassword,
        token: token!,
      },
    })
    expect(reset.status).toBe(true)

    await expect(
      auth.api.resetPassword({
        body: {
          newPassword: "AnotherPass1",
          token: token!,
        },
      })
    ).rejects.toThrow()

    const signedIn = await auth.api.signInEmail({
      body: {
        email,
        password: nextPassword,
      },
    })
    expect(signedIn.user.email).toBe(email)
  })
})
