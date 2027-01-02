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

const baseCarWash = {
  name: "Oza Kigali",
  location: "Kigali",
  defaultSettlementMode: "PAY_AT_COUNTER" as const,
  settlementPeriod: "DAILY" as const,
  creditWashPolicy: "EXCLUDE_UNTIL_PAID" as const,
}

describe("SettingsCarWashForm", () => {
  it("keeps the selected settlement mode after saving and sends it on subsequent saves", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    updateCarWash.mockResolvedValue({ ok: true, data: undefined })

    render(<SettingsCarWashForm carWash={baseCarWash} isOwner />)

    const select = screen.getByLabelText(
      "Who collects payment"
    ) as HTMLSelectElement
    expect(select.value).toBe("PAY_AT_COUNTER")

    await user.selectOptions(select, "OWNER_CUT")
    expect(select.value).toBe("OWNER_CUT")
    expect(screen.getByLabelText("Credit washes")).toBeTruthy()

    await user.selectOptions(screen.getByLabelText("Settlement period"), "MONTHLY")
    await user.selectOptions(
      screen.getByLabelText("Credit washes"),
      "WORKER_RESPONSIBLE"
    )

    await user.click(screen.getByRole("button", { name: "Save car wash" }))

    expect(updateCarWash).toHaveBeenNthCalledWith(1, {
      name: "Oza Kigali",
      location: "Kigali",
      defaultSettlementMode: "OWNER_CUT",
      showReceiptGrossAndPayouts: true,
      settlementPeriod: "MONTHLY",
      creditWashPolicy: "WORKER_RESPONSIBLE",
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
      settlementPeriod: "MONTHLY",
      creditWashPolicy: "WORKER_RESPONSIBLE",
    })
    expect(select.value).toBe("OWNER_CUT")
  })

  it("syncs controlled fields when carWash props change", () => {
    const { rerender } = render(
      <SettingsCarWashForm carWash={baseCarWash} isOwner />
    )

    const name = screen.getByLabelText("Name") as HTMLInputElement
    const location = screen.getByLabelText("Location") as HTMLInputElement
    const select = screen.getByLabelText(
      "Who collects payment"
    ) as HTMLSelectElement

    rerender(
      <SettingsCarWashForm
        carWash={{
          name: "Oza Remera",
          location: "Remera",
          defaultSettlementMode: "OWNER_CUT",
          settlementPeriod: "WEEKLY",
          creditWashPolicy: "WORKER_RESPONSIBLE",
        }}
        isOwner
      />
    )

    expect(name.value).toBe("Oza Remera")
    expect(location.value).toBe("Remera")
    expect(select.value).toBe("OWNER_CUT")
    expect(
      (screen.getByLabelText("Settlement period") as HTMLSelectElement).value
    ).toBe("WEEKLY")
  })

  it("toggles the receipt gross & worker payouts preference and syncs from props", async () => {
    const user = userEvent.setup()
    updateCarWash.mockResolvedValue({ ok: true, data: undefined })

    const { rerender } = render(
      <SettingsCarWashForm
        carWash={{
          ...baseCarWash,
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
      settlementPeriod: "DAILY",
      creditWashPolicy: "EXCLUDE_UNTIL_PAID",
      showReceiptGrossAndPayouts: false,
    })

    rerender(
      <SettingsCarWashForm
        carWash={{
          ...baseCarWash,
          showReceiptGrossAndPayouts: false,
        }}
        isOwner
      />
    )
    expect(toggle.getAttribute("aria-checked")).toBe("false")

    rerender(
      <SettingsCarWashForm
        carWash={{
          ...baseCarWash,
          showReceiptGrossAndPayouts: true,
        }}
        isOwner
      />
    )

    expect(toggle.getAttribute("aria-checked")).toBe("true")
  })
})
