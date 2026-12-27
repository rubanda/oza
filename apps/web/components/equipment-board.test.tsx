/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
const saveEquipment = vi.fn()
const deactivateEquipment = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/equipment", () => ({
  saveEquipment: (...args: unknown[]) => saveEquipment(...args),
  deactivateEquipment: (...args: unknown[]) => deactivateEquipment(...args),
  addStandardEquipmentKit: vi.fn(),
  updateEquipmentOps: vi.fn(),
}))

import { EquipmentBoard } from "./equipment-board"

const pump = {
  id: "eq-1",
  name: "Water pump",
  tracksReading: false,
  readingUnit: "",
  readingDecimals: 0,
  readingValue: null,
  status: "IN_SERVICE" as const,
  note: "",
  updatedAt: "2026-12-24T10:00:00.000Z",
  history: [],
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe("EquipmentBoard", () => {
  it("shows a newly added item when server data updates", () => {
    const { rerender } = render(
      <EquipmentBoard items={[pump]} hasAnyEquipment isOwner />
    )
    expect(screen.getByText("All (1)")).toBeTruthy()

    rerender(
      <EquipmentBoard
        items={[
          pump,
          {
            ...pump,
            id: "eq-2",
            name: "QA4 Pump",
          },
        ]}
        hasAnyEquipment
        isOwner
      />
    )

    expect(screen.getByText("QA4 Pump")).toBeTruthy()
    expect(screen.getByText("All (2)")).toBeTruthy()
  })

  it("does not trigger a duplicate client refresh after adding equipment", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    saveEquipment.mockResolvedValue({ ok: true })
    render(<EquipmentBoard items={[pump]} hasAnyEquipment isOwner />)

    await user.click(screen.getByRole("button", { name: "Add" }))
    await user.type(screen.getByLabelText("Name"), "QA4 Pump")
    await user.click(screen.getByRole("button", { name: "Add equipment" }))

    expect(saveEquipment).toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(toastSuccess).toHaveBeenCalledWith("QA4 Pump added", undefined)
  })

  it("asks for confirmation before removing equipment", async () => {
    const user = userEvent.setup()
    render(<EquipmentBoard items={[pump]} hasAnyEquipment isOwner />)

    await user.click(screen.getByRole("button", { name: /Water pump/ }))
    await user.click(screen.getByRole("button", { name: "Edit" }))
    await user.click(screen.getByRole("button", { name: "Remove" }))

    expect(deactivateEquipment).not.toHaveBeenCalled()
    expect(
      screen.getByRole("alertdialog", { name: "Remove this equipment?" })
    ).toBeTruthy()

    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(deactivateEquipment).not.toHaveBeenCalled()
  })

  it("filters equipment by search and hides reading fields until tracking is on", async () => {
    const user = userEvent.setup()
    render(
      <EquipmentBoard
        items={[
          pump,
          {
            ...pump,
            id: "eq-2",
            name: "Generator",
            status: "OUT_OF_SERVICE",
            note: "Fuel leak",
            history: [
              {
                id: "ev-1",
                status: "OUT_OF_SERVICE",
                note: "Fuel leak",
                readingValue: null,
                createdAt: "2026-12-24T10:00:00.000Z",
              },
            ],
          },
        ]}
        hasAnyEquipment
        isOwner
      />
    )

    await user.type(screen.getByLabelText("Search equipment"), "fuel")
    expect(screen.getByText("Generator")).toBeTruthy()
    expect(screen.queryByText("Water pump")).toBeNull()

    await user.click(screen.getByRole("button", { name: "Add" }))
    expect(screen.queryByLabelText("Unit")).toBeNull()
    expect(screen.queryByLabelText("Decimals")).toBeNull()
    await user.click(screen.getByLabelText("Track a reading"))
    expect(screen.getByLabelText("Unit")).toBeTruthy()
    expect(screen.getByLabelText("Decimals")).toBeTruthy()
  })

  it("shows an inline error when the equipment name is empty", async () => {
    const user = userEvent.setup()
    render(<EquipmentBoard items={[pump]} hasAnyEquipment isOwner />)

    await user.click(screen.getByRole("button", { name: "Add" }))
    await user.click(screen.getByRole("button", { name: "Add equipment" }))

    expect(screen.getByRole("alert").textContent).toBe(
      "Enter an equipment name."
    )
    expect(saveEquipment).not.toHaveBeenCalled()
  })

  it("shows maintenance history on the equipment detail sheet", async () => {
    const user = userEvent.setup()
    render(
      <EquipmentBoard
        items={[
          {
            ...pump,
            note: "Belt replaced",
            history: [
              {
                id: "ev-1",
                status: "IN_SERVICE",
                note: "Belt replaced",
                readingValue: null,
                createdAt: "2026-12-24T10:00:00.000Z",
              },
            ],
          },
        ]}
        hasAnyEquipment
        isOwner
      />
    )

    await user.click(screen.getByRole("button", { name: /Water pump/ }))
    expect(screen.getByText("Maintenance history")).toBeTruthy()
    expect(screen.getAllByText(/Belt replaced/).length).toBeGreaterThan(0)
  })
})
