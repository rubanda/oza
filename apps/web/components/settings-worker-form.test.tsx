/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/settings", () => ({
  saveWorker: vi.fn(),
  deleteWorker: vi.fn(),
}))

import { SettingsWorkerForm } from "./settings-worker-form"

afterEach(() => {
  cleanup()
})

describe("SettingsWorkerForm", () => {
  it("hides the commission value when category default is selected", async () => {
    const user = userEvent.setup()
    render(
      <SettingsWorkerForm
        isOwner
        worker={{
          id: "w-1",
          name: "Jean Bosco",
          phone: "0780000001",
          commissionType: "DEFAULT",
          commissionValue: 0,
          isActive: true,
        }}
      />
    )

    expect(screen.queryByLabelText("Commission value")).toBeNull()
    expect(
      screen.getByText("Uses the worker share from the vehicle category.")
    ).toBeTruthy()

    await user.selectOptions(screen.getByLabelText("Commission"), "FIXED")
    expect(screen.getByLabelText("Commission value")).toBeTruthy()
    expect(
      (screen.getByLabelText("Commission value") as HTMLInputElement).value
    ).not.toBe("0")
  })
})
