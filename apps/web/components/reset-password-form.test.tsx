/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    prefetch: vi.fn(),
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
    resetPassword: vi.fn(),
  },
}))

import { ResetPasswordForm } from "./reset-password-form"

afterEach(() => {
  cleanup()
})

describe("ResetPasswordForm", () => {
  it("shows an inline error for short passwords", async () => {
    const user = userEvent.setup()
    render(<ResetPasswordForm token="valid-token" />)

    await user.type(screen.getByLabelText("New password"), "short")
    await user.type(screen.getByLabelText("Confirm new password"), "short")
    await user.click(screen.getByRole("button", { name: /save password/i }))

    expect(await screen.findByText("Use at least 8 characters.")).toBeTruthy()
  })

  it("explains an invalid or missing token", () => {
    render(<ResetPasswordForm token={null} invalidToken />)
    expect(
      screen.getByText(
        "This reset link is invalid or has expired. Request a new one."
      )
    ).toBeTruthy()
  })
})
