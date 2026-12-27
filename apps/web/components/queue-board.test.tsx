/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
const updateWashStatus = vi.fn()
const updatePaymentStatus = vi.fn()
const updateRemittance = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/wash-jobs", () => ({
  updateWashStatus: (...args: unknown[]) => updateWashStatus(...args),
  updatePaymentStatus: (...args: unknown[]) => updatePaymentStatus(...args),
  updateRemittance: (...args: unknown[]) => updateRemittance(...args),
}))

import { QueueBoard } from "./queue-board"

const paidRemittedJob = {
  id: "job-1",
  plate: "RAB123A",
  categoryName: "Small Car",
  chargedAmount: 3000,
  ownerExpectedCut: 1500,
  settlementMode: "OWNER_CUT" as const,
  status: "DONE" as const,
  paymentStatus: "MOMO" as const,
  remittedAt: "2026-12-24T10:00:00.000Z",
  startedAt: "2026-12-24T09:00:00.000Z",
  workers: [{ workerName: "Aline Uwase", shareAmount: 1500 }],
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe("QueueBoard void confirmation", () => {
  it("asks for confirmation and warns when the wash is paid and remitted", async () => {
    const user = userEvent.setup()
    updateWashStatus.mockResolvedValue({ ok: true })

    render(<QueueBoard jobs={[paidRemittedJob]} isOwner />)

    await user.click(screen.getByRole("tab", { name: "Done (1)" }))
    await user.click(screen.getByRole("button", { name: /RAB 123 A/i }))
    await user.click(screen.getByRole("button", { name: "Void wash" }))

    expect(updateWashStatus).not.toHaveBeenCalled()
    expect(
      screen.getByRole("alertdialog", { name: "Void this wash?" })
    ).toBeTruthy()
    expect(
      screen.getByText(/RAB 123 A · Small Car · Wash · 3,000 RWF/)
    ).toBeTruthy()
    expect(screen.getByText("This wash is already marked done.")).toBeTruthy()
    expect(
      screen.getByText("This wash is already marked as paid.")
    ).toBeTruthy()
    expect(
      screen.getByText("The owner cut has already been remitted.")
    ).toBeTruthy()

    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(updateWashStatus).not.toHaveBeenCalled()
  })

  it("voids the wash only after confirmation", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    updateWashStatus.mockResolvedValue({ ok: true })

    render(<QueueBoard jobs={[paidRemittedJob]} isOwner />)

    await user.click(screen.getByRole("tab", { name: "Done (1)" }))
    await user.click(screen.getByRole("button", { name: /RAB 123 A/i }))
    await user.click(screen.getByRole("button", { name: "Void wash" }))
    const dialog = screen.getByRole("alertdialog", { name: "Void this wash?" })
    await user.click(within(dialog).getByRole("button", { name: "Void wash" }))

    expect(updateWashStatus).toHaveBeenCalledWith({
      washJobId: "job-1",
      status: "VOIDED",
    })
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith("RAB 123 A voided")
    })
  })

  it("shows toast feedback for mark done, payment change, remittance, and errors", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    const toastError = vi.spyOn(toast, "error")
    updateWashStatus.mockResolvedValueOnce({ ok: true })
    updatePaymentStatus.mockResolvedValueOnce({ ok: true })
    updateRemittance.mockResolvedValueOnce({ ok: true })

    render(
      <QueueBoard
        jobs={[
          {
            ...paidRemittedJob,
            status: "IN_PROGRESS",
            paymentStatus: "UNPAID",
            remittedAt: null,
          },
        ]}
        isOwner
      />
    )

    await user.click(screen.getByRole("button", { name: "Done" }))
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith("RAB 123 A marked done")
    })

    await user.click(screen.getByRole("button", { name: /RAB 123 A/i }))
    await user.click(screen.getByRole("button", { name: "Cash" }))
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith("Payment updated to Cash", {
        description: "RAB 123 A",
      })
    })

    await user.click(screen.getByRole("switch"))
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(
        "Owner's cut marked remitted",
        {
          description: "RAB 123 A · 1,500 RWF",
        }
      )
    })

    updatePaymentStatus.mockResolvedValueOnce({
      ok: false,
      error: "Payment failed.",
    })
    await user.click(screen.getByRole("button", { name: "MoMo" }))
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith("Payment failed.")
    })
  })
})

describe("QueueBoard polish", () => {
  it("flags a stale unpaid wash and uses the full worker name", () => {
    const startedAt = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString()
    render(
      <QueueBoard
        jobs={[
          {
            ...paidRemittedJob,
            status: "IN_PROGRESS",
            paymentStatus: "UNPAID",
            remittedAt: null,
            startedAt,
            workers: [{ workerName: "Jean Bosco", shareAmount: 1500 }],
          },
        ]}
        isOwner
      />
    )

    expect(screen.getByText("Overdue")).toBeTruthy()
    expect(screen.getByText(/Jean Bosco/)).toBeTruthy()
    expect(screen.getByText("Washes still in progress")).toBeTruthy()
  })

  it("does not repeat Owner cut remitted as both label and status", async () => {
    const user = userEvent.setup()
    render(<QueueBoard jobs={[paidRemittedJob]} isOwner />)

    await user.click(screen.getByRole("tab", { name: "Done (1)" }))
    await user.click(screen.getByRole("button", { name: /RAB 123 A/i }))

    expect(screen.getAllByText("Owner's cut").length).toBeGreaterThan(0)
    expect(screen.getByText(/Remitted ·/)).toBeTruthy()
    expect(screen.queryByText("Owner cut remitted")).toBeNull()
  })

  it("shows service and Simonize summary on row, detail sheet, and void confirm", async () => {
    const user = userEvent.setup()
    render(
      <QueueBoard
        jobs={[
          {
            ...paidRemittedJob,
            serviceType: "CLEANING",
            simonize: true,
            simonizePrice: 1000,
            chargedAmount: 4000,
          },
        ]}
        isOwner
      />
    )

    await user.click(screen.getByRole("tab", { name: "Done (1)" }))
    expect(screen.getByText(/Small Car · Cleaning \+ Simonize/)).toBeTruthy()

    await user.click(screen.getByRole("button", { name: /RAB 123 A/i }))
    await user.click(screen.getByRole("button", { name: "Void wash" }))
    expect(
      screen.getByText(
        /RAB 123 A · Small Car · Cleaning \+ Simonize · 4,000 RWF/
      )
    ).toBeTruthy()
  })
})
