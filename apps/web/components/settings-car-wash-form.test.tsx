/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, describe, expect, it, vi } from "vitest"

const updateCarWash = vi.fn()

vi.mock("@/actions/settings", () => ({
  updateCarWash: (...args: unknown[]) => updateCarWash(...args),
}))

import { SettingsCarWashForm } from "./settings-car-wash-form"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe("SettingsCarWashForm", () => {
  it("keeps the selected settlement mode after saving and sends it on subsequent saves", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    updateCarWash.mockResolvedValue({ ok: true, data: undefined })

    render(
      <SettingsCarWashForm
        carWash={{
          name: "Oza Kigali",
          location: "Kigali",
          defaultSettlementMode: "PAY_AT_COUNTER",
        }}
        isOwner
      />
    )

    const select = screen.getByLabelText(
      "Default settlement"
    ) as HTMLSelectElement
    expect(select.value).toBe("PAY_AT_COUNTER")

    await user.selectOptions(select, "OWNER_CUT")
    expect(select.value).toBe("OWNER_CUT")

    await user.click(screen.getByRole("button", { name: "Save car wash" }))

    expect(updateCarWash).toHaveBeenNthCalledWith(1, {
      name: "Oza Kigali",
      location: "Kigali",
      defaultSettlementMode: "OWNER_CUT",
      showReceiptGrossAndPayouts: true,
    })
    expect(toastSuccess).toHaveBeenCalledWith("Car wash settings saved")
    expect(select.value).toBe("OWNER_CUT")

    const location = screen.getByLabelText("Location")
    await user.clear(location)
    await user.type(location, "Remera")
    await user.click(screen.getByRole("button", { name: "Save car wash" }))

    expect(updateCarWash).toHaveBeenNthCalledWith(2, {
      name: "Oza Kigali",
      location: "Remera",
      defaultSettlementMode: "OWNER_CUT",
      showReceiptGrossAndPayouts: true,
    })
    expect(select.value).toBe("OWNER_CUT")
  })

  it("syncs controlled fields when carWash props change", () => {
    const { rerender } = render(
      <SettingsCarWashForm
        carWash={{
          name: "Oza Kigali",
          location: "Kigali",
          defaultSettlementMode: "PAY_AT_COUNTER",
        }}
        isOwner
      />
    )

    const name = screen.getByLabelText("Name") as HTMLInputElement
    const location = screen.getByLabelText("Location") as HTMLInputElement
    const select = screen.getByLabelText(
      "Default settlement"
    ) as HTMLSelectElement

    rerender(
      <SettingsCarWashForm
        carWash={{
          name: "Oza Remera",
          location: "Remera",
          defaultSettlementMode: "OWNER_CUT",
        }}
        isOwner
      />
    )

    expect(name.value).toBe("Oza Remera")
    expect(location.value).toBe("Remera")
    expect(select.value).toBe("OWNER_CUT")
    expect(
      screen.getByText(
        "Worker collects from the customer and remits the owner's cut. Applies to all new washes for this car wash."
      )
    ).toBeTruthy()
  })

  it("toggles the receipt gross & worker payouts preference and syncs from props", async () => {
    const user = userEvent.setup()
    updateCarWash.mockResolvedValue({ ok: true, data: undefined })

    const { rerender } = render(
      <SettingsCarWashForm
        carWash={{
          name: "Oza Kigali",
          location: "Kigali",
          defaultSettlementMode: "PAY_AT_COUNTER",
          showReceiptGrossAndPayouts: true,
        }}
        isOwner
      />
    )

    const toggle = screen.getByRole("switch", {
      name: /Show gross & worker payouts on receipts/i,
    })
    expect(toggle.getAttribute("aria-checked")).toBe("true")

    await user.click(toggle)
    expect(toggle.getAttribute("aria-checked")).toBe("false")

    await user.click(screen.getByRole("button", { name: "Save car wash" }))

    expect(updateCarWash).toHaveBeenCalledWith({
      name: "Oza Kigali",
      location: "Kigali",
      defaultSettlementMode: "PAY_AT_COUNTER",
      showReceiptGrossAndPayouts: false,
    })

    rerender(
      <SettingsCarWashForm
        carWash={{
          name: "Oza Kigali",
          location: "Kigali",
          defaultSettlementMode: "PAY_AT_COUNTER",
          showReceiptGrossAndPayouts: false,
        }}
        isOwner
      />
    )
    expect(toggle.getAttribute("aria-checked")).toBe("false")

    rerender(
      <SettingsCarWashForm
        carWash={{
          name: "Oza Kigali",
          location: "Kigali",
          defaultSettlementMode: "PAY_AT_COUNTER",
          showReceiptGrossAndPayouts: true,
        }}
        isOwner
      />
    )

    expect(toggle.getAttribute("aria-checked")).toBe("true")
  })
})
