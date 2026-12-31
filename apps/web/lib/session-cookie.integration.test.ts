import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { db } from "@/db"
import { user } from "@/db/schema"
import { auth } from "@/lib/auth"

const email = `cookie-${Date.now()}@oza.test`
const password = "ValidPass1"
const largeImage = `data:image/jpeg;base64,${"A".repeat(20_000)}`

function cookieHeaderSize(response: Response) {
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie") ?? ""].filter(Boolean)

  return {
    cookies,
    totalBytes: cookies.reduce((sum, cookie) => sum + cookie.length, 0),
  }
}

async function cleanup() {
  const existing = await db.query.user.findFirst({
    where: eq(user.email, email),
  })
  if (existing) {
    await db.delete(user).where(eq(user.id, existing.id))
  }
}

describe("session cookies stay small", () => {
  beforeAll(async () => {
    await cleanup()
    await auth.api.signUpEmail({
      body: {
        name: "Cookie Tester",
        email,
        password,
      },
    })
    await db
      .update(user)
      .set({ image: largeImage })
      .where(eq(user.email, email))
  })

  afterAll(async () => {
    await cleanup()
  })

  it("does not copy a large profile image into Better Auth cookies", async () => {
    expect(auth.options.session?.cookieCache?.enabled).toBe(false)

    const response = await auth.api.signInEmail({
      body: { email, password },
      asResponse: true,
    })

    expect(response.status).toBe(200)

    const { cookies, totalBytes } = cookieHeaderSize(response)
    expect(cookies.some((cookie) => cookie.includes("session_token"))).toBe(
      true
    )
    expect(cookies.some((cookie) => cookie.includes("session_data"))).toBe(
      false
    )
    expect(cookies.join("")).not.toContain("data:image")
    expect(totalBytes).toBeLessThan(4096)
  })
})
