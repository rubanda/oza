/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/team", () => ({
  addTeamMember: vi.fn(),
  updateTeamMember: vi.fn(),
  removeTeamMember: vi.fn(),
}))

import { SettingsTeamForm } from "./settings-team-form"

afterEach(() => {
  cleanup()
})

describe("SettingsTeamForm", () => {
  it("asks the owner for a starting password when adding a team member", () => {
    render(<SettingsTeamForm isOwner />)

    expect(screen.getByLabelText("Starting password")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Add team member" })).toBeTruthy()
  })

  it("hides edit actions when a manager views a team member", () => {
    render(
      <SettingsTeamForm
        isOwner={false}
        member={{
          id: "m-1",
          name: "Aline Manager",
          email: "aline@oza.rw",
          role: "MANAGER",
          isActive: true,
        }}
      />
    )

    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull()
    expect((screen.getByLabelText("Name") as HTMLInputElement).disabled).toBe(
      true
    )
  })
})
