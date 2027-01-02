/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

const settleWorker = vi.fn()
const push = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push,
  }),
}))

vi.mock("@/actions/expenses", () => ({
  createExpense: vi.fn(),
}))

vi.mock("@/actions/workers", () => ({
  settleWorker: (...args: unknown[]) => settleWorker(...args),
}))

import { WorkersBoard } from "./workers-board"
import { addKigaliDays, kigaliToday } from "@/lib/dates"

const today = kigaliToday()

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("WorkersBoard", () => {
  it("shows No washes instead of Settled for idle workers", () => {
    render(
      <WorkersBoard
        date={today}
        rows={[
          {
            worker: {
              id: "w-1",
              name: "Eric Niyonsenga",
              phone: "",
              isActive: true,
            },
            cars: 0,
            earned: 0,
            remittanceOwed: 0,
            advances: 0,
            counterPayDue: 0,
            net: 0,
          },
          {
            worker: {
              id: "w-2",
              name: "Aline Uwase",
              phone: "",
              isActive: true,
            },
            cars: 2,
            earned: 3000,
            remittanceOwed: 0,
            advances: 0,
            counterPayDue: 0,
            net: 0,
          },
        ]}
      />
    )

    expect(screen.getByText("No washes")).toBeTruthy()
    expect(screen.getByText("Settled")).toBeTruthy()
  })

  it("shows Not settled for offsetting zero-net unsettled workers and lets you settle them", async () => {
    const user = userEvent.setup()
    settleWorker.mockResolvedValue({ ok: true, data: undefined })

    render(
      <WorkersBoard
        date={today}
        rows={[
          {
            worker: {
              id: "w-offset",
              name: "Jean Bosco",
              phone: "",
              isActive: true,
            },
            cars: 2,
            earned: 3000,
            remittanceOwed: 1500,
            advances: 0,
            counterPayDue: 1500,
            net: 0,
          },
          {
            worker: {
              id: "w-done",
              name: "Aline Uwase",
              phone: "",
              isActive: true,
            },
            cars: 1,
            earned: 1500,
            remittanceOwed: 0,
            advances: 0,
            counterPayDue: 0,
            net: 0,
          },
        ]}
      />
    )

    expect(screen.getByRole("button", { name: "Not settled (1)" })).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Not settled (1)" }))
    expect(screen.getByText("Jean Bosco")).toBeTruthy()
    expect(screen.queryByText("Aline Uwase")).toBeNull()
    expect(screen.getByText("Not settled")).toBeTruthy()

    await user.click(screen.getByRole("button", { name: /Jean Bosco/ }))
    await user.click(screen.getByRole("button", { name: "Mark settled" }))
    expect(screen.getByText("Confirm settlement")).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Confirm settle" }))

    expect(settleWorker).toHaveBeenCalledWith({
      workerId: "w-offset",
      date: today,
      from: today,
      to: today,
      confirmed: true,
      idempotencyKey: expect.any(String),
    })
  })

  it("surfaces earlier unsettled periods even with zero washes today and settles them", async () => {
    const user = userEvent.setup()
    const yesterday = addKigaliDays(today, -1)
    settleWorker.mockResolvedValue({ ok: true, data: undefined })

    render(
      <WorkersBoard
        date={today}
        rows={[
          {
            worker: {
              id: "w-prev",
              name: "Claude Mugisha",
              phone: "",
              isActive: true,
            },
            cars: 0,
            earned: 0,
            remittanceOwed: 0,
            advances: 0,
            counterPayDue: 0,
            net: 0,
            otherUnsettledDays: [
              {
                date: yesterday,
                cars: 2,
                earned: 3000,
                remittanceOwed: 8000,
                advances: 0,
                counterPayDue: 0,
                net: -8000,
              },
            ],
          },
        ]}
      />
    )

    expect(screen.getByText("Not settled")).toBeTruthy()
    expect(screen.getByText(/1 earlier period unsettled/)).toBeTruthy()
    expect(screen.getByText("Collect 8,000")).toBeTruthy()

    await user.click(screen.getByRole("button", { name: /Claude Mugisha/ }))
    expect(screen.getByText("Unsettled earlier periods")).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Collect 8,000" }))
    expect(screen.getByText("Confirm settlement")).toBeTruthy()
    await user.click(
      screen.getByRole("button", {
        name: /Collect .* & settle/,
      })
    )

    expect(settleWorker).toHaveBeenCalledWith({
      workerId: "w-prev",
      date: yesterday,
      from: yesterday,
      to: yesterday,
      confirmed: true,
      idempotencyKey: expect.any(String),
    })
  })

  it("labels a later unsettled day relative to the selected date, not as earlier", () => {
    const selected = "2026-12-30"
    const later = "2026-12-31"

    render(
      <WorkersBoard
        date={selected}
        rows={[
          {
            worker: {
              id: "w-later",
              name: "Patrick Later",
              phone: "",
              isActive: true,
            },
            cars: 0,
            earned: 0,
            remittanceOwed: 0,
            advances: 0,
            counterPayDue: 0,
            net: 0,
            otherUnsettledDays: [
              {
                date: later,
                cars: 1,
                earned: 1000,
                remittanceOwed: 2000,
                advances: 0,
                counterPayDue: 0,
                net: -2000,
              },
            ],
          },
        ]}
      />
    )

    expect(screen.getByText(/1 later period unsettled/)).toBeTruthy()
    expect(screen.queryByText(/earlier period unsettled/)).toBeNull()
    expect(screen.getByText("Collect 2,000")).toBeTruthy()
  })
})
