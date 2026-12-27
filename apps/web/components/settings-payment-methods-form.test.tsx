/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, describe, expect, it, vi } from "vitest"

const updatePaymentMethods = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/settings", () => ({
  updatePaymentMethods: (...args: unknown[]) => updatePaymentMethods(...args),
}))

import { SettingsPaymentMethodsForm } from "./settings-payment-methods-form"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe("SettingsPaymentMethodsForm", () => {
  it("saves the enabled payment methods", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    updatePaymentMethods.mockResolvedValue({ ok: true })

    render(
      <SettingsPaymentMethodsForm
        enabledMethods={["CASH", "MOMO", "AIRTEL_MONEY"]}
        isOwner
      />
    )

    await user.click(screen.getByLabelText("Credit"))
    await user.click(
      screen.getByRole("button", { name: "Save payment methods" })
    )

    expect(updatePaymentMethods).toHaveBeenCalledWith({
      methods: ["CASH", "MOMO", "AIRTEL_MONEY", "CREDIT"],
    })
    expect(toastSuccess).toHaveBeenCalledWith("Payment methods saved")
  })
})
