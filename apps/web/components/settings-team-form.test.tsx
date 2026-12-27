/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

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

import { addTeamMember, updateTeamMember } from "@/actions/team"
import { SettingsTeamForm } from "./settings-team-form"

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("SettingsTeamForm", () => {
  it("asks the owner for a starting password and defaults role to Manager when adding", () => {
    render(<SettingsTeamForm isOwner />)

    expect(screen.getByLabelText("Starting password")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Add team member" })).toBeTruthy()
    const roleSelect = screen.getByLabelText("Role") as HTMLSelectElement
    expect(roleSelect.value).toBe("MANAGER")
    expect(roleSelect.disabled).toBe(false)
  })

  it("submits selected OWNER role when adding a team member", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    vi.mocked(addTeamMember).mockResolvedValue({
      ok: true,
      data: { id: "new-owner" },
    })

    render(<SettingsTeamForm isOwner />)

    await user.type(screen.getByLabelText("Name"), "Claude Owner")
    await user.type(screen.getByLabelText("Email"), "claude@oza.rw")
    await user.selectOptions(screen.getByLabelText("Role"), "OWNER")
    await user.type(screen.getByLabelText("Starting password"), "StrongPass12")
    await user.type(screen.getByLabelText("Confirm password"), "StrongPass12")
    await user.click(screen.getByRole("button", { name: "Add team member" }))

    await waitFor(() => {
      expect(addTeamMember).toHaveBeenCalledWith({
        name: "Claude Owner",
        email: "claude@oza.rw",
        password: "StrongPass12",
        role: "OWNER",
      })
      expect(toastSuccess).toHaveBeenCalledWith("Claude Owner added to team")
    })
  })

  it("allows an owner to promote a manager to owner", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    vi.mocked(updateTeamMember).mockResolvedValue({
      ok: true,
      data: undefined,
    })

    render(
      <SettingsTeamForm
        isOwner
        member={{
          id: "m-1",
          name: "Aline Manager",
          email: "aline@oza.rw",
          role: "MANAGER",
          isActive: true,
        }}
      />
    )

    await user.selectOptions(screen.getByLabelText("Role"), "OWNER")
    await user.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() => {
      expect(updateTeamMember).toHaveBeenCalledWith({
        id: "m-1",
        name: "Aline Manager",
        role: "OWNER",
        isActive: true,
      })
      expect(toastSuccess).toHaveBeenCalledWith("Aline Manager updated")
    })
  })

  it("allows an owner to edit another owner and change them to manager", async () => {
    const user = userEvent.setup()
    vi.mocked(updateTeamMember).mockResolvedValue({
      ok: true,
      data: undefined,
    })

    render(
      <SettingsTeamForm
        isOwner
        isSelf={false}
        member={{
          id: "o-2",
          name: "Second Owner",
          email: "second@oza.rw",
          role: "OWNER",
          isActive: true,
        }}
      />
    )

    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy()

    await user.selectOptions(screen.getByLabelText("Role"), "MANAGER")
    await user.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() => {
      expect(updateTeamMember).toHaveBeenCalledWith({
        id: "o-2",
        name: "Second Owner",
        role: "MANAGER",
        isActive: true,
      })
    })
  })

  it("disables edits when an owner views themselves", () => {
    render(
      <SettingsTeamForm
        isOwner
        isSelf
        member={{
          id: "o-1",
          name: "Current Owner",
          email: "owner@oza.rw",
          role: "OWNER",
          isActive: true,
        }}
      />
    )

    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull()
    expect((screen.getByLabelText("Name") as HTMLInputElement).disabled).toBe(
      true
    )
    expect((screen.getByLabelText("Role") as HTMLSelectElement).disabled).toBe(
      true
    )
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
    expect((screen.getByLabelText("Role") as HTMLSelectElement).disabled).toBe(
      true
    )
  })
})
