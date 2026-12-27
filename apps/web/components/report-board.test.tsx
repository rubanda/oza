/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
const push = vi.fn()
const createExpense = vi.fn()
const deleteExpense = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    push,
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
import {
  addKigaliDays,
  kigaliToday,
  lastKigaliDays,
  type ReportRange,
} from "@/lib/dates"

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
  }[] = [],
  range: {
    range?: ReportRange
    from?: string
    to?: string
  } = {}
) {
  const expenseTotal = expenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  )
  return {
    carWashName: "Oza Pilot Kigali",
    range: range.range ?? ("today" as const),
    from: range.from ?? today,
    to: range.to ?? today,
    isOwner: true,
    pendingWorkers: 0,
    pendingCollect: 0,
    workers: [],
    totals: {
      cars: 0,
      cash: 0,
      mobileMoney: 0,
      creditCollected: 0,
      remittedCollected: 0,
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
  vi.restoreAllMocks()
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

  it("does not trigger a duplicate client refresh after logging an expense", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    createExpense.mockResolvedValue({ ok: true })
    render(<ReportBoard data={reportData()} />)

    await user.click(screen.getByRole("button", { name: "+ Log" }))
    await user.type(screen.getByLabelText("Amount (RWF)"), "500")
    await user.click(screen.getByRole("button", { name: "Save expense" }))

    expect(createExpense).toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(toastSuccess).toHaveBeenCalledWith("Soap expense logged", {
      description: "500 RWF",
    })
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

describe("ReportBoard custom range", () => {
  it.each(["today", "1w", "1m", "3m"] as const)(
    "defaults Custom from %s to the last 7 days",
    async (range) => {
      const user = userEvent.setup()
      const month = lastKigaliDays(30, today)
      const week = lastKigaliDays(7, today)
      render(
        <ReportBoard
          data={reportData([], {
            range,
            from: range === "today" ? today : month.from,
            to: range === "today" ? today : month.to,
          })}
        />
      )

      await user.click(screen.getByRole("button", { name: "Custom" }))

      expect(push).toHaveBeenCalledWith(
        `/dashboard/report?range=custom&from=${week.from}&to=${week.to}`
      )
    }
  )

  it("keeps edited Custom bounds when Custom is already selected", async () => {
    const user = userEvent.setup()
    const from = addKigaliDays(today, -10)
    const to = addKigaliDays(today, -2)
    render(
      <ReportBoard
        data={reportData([], {
          range: "custom",
          from,
          to,
        })}
      />
    )

    await user.click(screen.getByRole("button", { name: "Custom" }))

    expect(push).toHaveBeenCalledWith(
      `/dashboard/report?range=custom&from=${from}&to=${to}`
    )
  })

  it("renders the By service breakdown with Wash, Cleaning, and Simonize", () => {
    render(
      <ReportBoard
        data={{
          ...reportData(),
          services: {
            wash: { cars: 2, charged: 9000 },
            cleaning: { cars: 1, charged: 3000 },
            simonize: { cars: 1, revenue: 1000 },
          },
        }}
      />
    )

    expect(screen.getByText("By service")).toBeTruthy()
    expect(screen.getByText("Wash · 2 cars")).toBeTruthy()
    expect(screen.getByText("9,000 RWF")).toBeTruthy()
    expect(screen.getByText("Cleaning · 1 car")).toBeTruthy()
    expect(screen.getByText("3,000 RWF")).toBeTruthy()
    expect(screen.getByText("Simonize add-on · 1 car")).toBeTruthy()
    expect(screen.getByText("+ 1,000 RWF")).toBeTruthy()
  })
})
