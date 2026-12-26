/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ConfirmDialog } from "./confirm-dialog"

afterEach(() => {
  cleanup()
})

describe("ConfirmDialog", () => {
  it("cancels without confirming", async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onCancel = vi.fn()

    render(
      <ConfirmDialog
        open
        title="Delete this expense?"
        description="Soap · 500 RWF"
        confirmLabel="Delete expense"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    )

    expect(
      screen.getByRole("alertdialog", { name: "Delete this expense?" })
    ).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("confirms the destructive action", async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()

    render(
      <ConfirmDialog
        open
        title="Remove this equipment?"
        confirmLabel="Remove"
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    )

    await user.click(screen.getByRole("button", { name: "Remove" }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("disables actions while the mutation is pending", () => {
    render(
      <ConfirmDialog
        open
        title="Void this wash?"
        confirmLabel="Void wash"
        pending
        pendingLabel="Voiding..."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    )

    expect(
      (screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement)
        .disabled
    ).toBe(true)
    expect(
      (screen.getByRole("button", { name: "Voiding..." }) as HTMLButtonElement)
        .disabled
    ).toBe(true)
  })
})
