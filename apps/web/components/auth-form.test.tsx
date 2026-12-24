/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
const prefetch = vi.fn()
const signInEmail = vi.fn()
const signUpEmail = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push,
    prefetch,
    refresh: vi.fn(),
  }),
}))

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string
    children: ReactNode
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}))

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: { email: (...args: unknown[]) => signInEmail(...args) },
    signUp: { email: (...args: unknown[]) => signUpEmail(...args) },
  },
}))

import { AuthForm } from "./auth-form"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("AuthForm login", () => {
  it("does not expose or prefill pilot credentials by default", () => {
    render(<AuthForm mode="login" />)

    expect(screen.queryByText(/pilot owner login/i)).toBeNull()
    expect(screen.queryByText(/owner@oza\.rw/i)).toBeNull()
    expect(screen.queryByText(/OzaPilot2026!/)).toBeNull()
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("")
    expect((screen.getByLabelText("Password") as HTMLInputElement).value).toBe(
      ""
    )
    expect(
      screen
        .getByRole("link", { name: "Forgot password?" })
        .getAttribute("href")
    ).toBe("/forgot-password")
  })

  it("shows an inline error for short passwords", async () => {
    const user = userEvent.setup()
    render(<AuthForm mode="login" />)

    await user.type(screen.getByLabelText("Email"), "owner@oza.rw")
    await user.type(screen.getByLabelText("Password"), "badpass")
    await user.click(screen.getByRole("button", { name: /sign in/i }))

    expect(await screen.findByText("Use at least 8 characters.")).toBeTruthy()
    expect(signInEmail).not.toHaveBeenCalled()
  })

  it("keeps a signing-in state until navigation after a successful login", async () => {
    const user = userEvent.setup()
    let resolveSignIn: (value: { error: null }) => void = () => undefined
    signInEmail.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSignIn = resolve
        })
    )

    render(<AuthForm mode="login" />)
    await user.type(screen.getByLabelText("Email"), "owner@oza.rw")
    await user.type(screen.getByLabelText("Password"), "OzaPilot2026!")
    await user.click(screen.getByRole("button", { name: /sign in/i }))

    const pendingButton = await screen.findByRole("button", {
      name: /signing in/i,
    })
    expect(pendingButton).toHaveProperty("disabled", true)

    resolveSignIn({ error: null })

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/dashboard/new")
    })
    expect(screen.getByRole("button", { name: /signing in/i })).toHaveProperty(
      "disabled",
      true
    )
  })
})

describe("AuthForm signup", () => {
  it("shows an inline error for short passwords", async () => {
    const user = userEvent.setup()
    render(<AuthForm mode="signup" />)

    await user.type(screen.getByLabelText("Your name"), "New Owner")
    await user.type(screen.getByLabelText("Email"), "new@oza.rw")
    await user.type(screen.getByLabelText("Password"), "short")
    await user.click(screen.getByRole("button", { name: /create account/i }))

    expect(await screen.findByText("Use at least 8 characters.")).toBeTruthy()
    expect(signUpEmail).not.toHaveBeenCalled()
  })
})
