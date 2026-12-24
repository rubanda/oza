/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
const createExpense = vi.fn()
const deleteExpense = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    push: vi.fn(),
  }),
}))

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string
    children: React.ReactNode
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("@/actions/expenses", () => ({
  createExpense: (...args: unknown[]) => createExpense(...args),
  deleteExpense: (...args: unknown[]) => deleteExpense(...args),
}))

import { ReportBoard } from "./report-board"
import { kigaliToday } from "@/lib/dates"

const today = kigaliToday()

function reportData(
  expenses: {
    id: string
    type: "SOAP"
    amount: number
    note: string
    workerId: string | null
    occurredOn: string
    createdAt: string
  }[] = []
) {
  const expenseTotal = expenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  )
  return {
    carWashName: "Oza Pilot Kigali",
    range: "today" as const,
    from: today,
    to: today,
    isOwner: true,
    pendingWorkers: 0,
    pendingCollect: 0,
    workers: [],
    totals: {
      cars: 0,
      cash: 0,
      mobileMoney: 0,
      pendingRemittances: 0,
      unpaidCounter: 0,
      expenses: expenseTotal,
      gross: 0,
      workerEarnings: 0,
      ownerCut: 0,
      ownerCollected: 0,
      netOwnerProfit: -expenseTotal,
    },
    categories: [],
    expenses,
  }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("ReportBoard expenses", () => {
  it("shows newly logged expenses when server data updates", () => {
    const { rerender } = render(<ReportBoard data={reportData()} />)
    expect(screen.getByText("No expenses logged today.")).toBeTruthy()

    rerender(
      <ReportBoard
        data={reportData([
          {
            id: "exp-1",
            type: "SOAP",
            amount: 500,
            note: "qa4-expense",
            workerId: null,
            occurredOn: today,
            createdAt: `${today}T10:00:00.000Z`,
          },
        ])}
      />
    )

    expect(screen.getByText("Soap")).toBeTruthy()
    expect(screen.getByText(/qa4-expense/)).toBeTruthy()
    expect(screen.getAllByText(/500 RWF/).length).toBeGreaterThan(0)
  })

  it("refreshes after logging an expense", async () => {
    const user = userEvent.setup()
    createExpense.mockResolvedValue({ ok: true })
    render(<ReportBoard data={reportData()} />)

    await user.click(screen.getByRole("button", { name: "+ Log" }))
    await user.type(screen.getByLabelText("Amount (RWF)"), "500")
    await user.click(screen.getByRole("button", { name: "Save expense" }))

    expect(createExpense).toHaveBeenCalled()
    expect(refresh).toHaveBeenCalled()
  })

  it("asks for confirmation before deleting an expense", async () => {
    const user = userEvent.setup()
    deleteExpense.mockResolvedValue({ ok: true })
    render(
      <ReportBoard
        data={reportData([
          {
            id: "exp-1",
            type: "SOAP",
            amount: 500,
            note: "qa4-expense",
            workerId: null,
            occurredOn: today,
            createdAt: `${today}T10:00:00.000Z`,
          },
        ])}
      />
    )

    await user.click(screen.getByRole("button", { name: /Soap/ }))
    await user.click(screen.getByRole("button", { name: "Delete expense" }))

    expect(deleteExpense).not.toHaveBeenCalled()
    expect(
      screen.getByRole("alertdialog", { name: "Delete this expense?" })
    ).toBeTruthy()

    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(deleteExpense).not.toHaveBeenCalled()
  })
})
