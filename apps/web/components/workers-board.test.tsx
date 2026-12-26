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

vi.mock("@/actions/expenses", () => ({
  createExpense: vi.fn(),
}))

vi.mock("@/actions/workers", () => ({
  settleWorker: vi.fn(),
}))

import { WorkersBoard } from "./workers-board"

afterEach(() => {
  cleanup()
})

describe("WorkersBoard", () => {
  it("shows No washes instead of Settled for idle workers", () => {
    render(
      <WorkersBoard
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
})
