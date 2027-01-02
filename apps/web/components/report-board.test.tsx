/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
const push = vi.fn()
const prefetch = vi.fn()
const createExpense = vi.fn()
const deleteExpense = vi.fn()
const settleWorker = vi.fn()
const updateReceiptPreferences = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    push,
    prefetch,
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

vi.mock("@/actions/workers", () => ({
  settleWorker: (...args: unknown[]) => settleWorker(...args),
}))

vi.mock("@/actions/settings", () => ({
  updateReceiptPreferences: (...args: unknown[]) =>
    updateReceiptPreferences(...args),
}))

import { ReportBoard } from "./report-board"
import {
  addKigaliDays,
  formatKigaliWeekdayDate,
  kigaliToday,
  lastKigaliDays,
  type ReportRange,
} from "@/lib/dates"

const today = kigaliToday()

function reportData(
  expenses: {
    id: string
    type: "SOAP" | "OTHER"
    customName?: string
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
  const expenseTotal = expenses
    .filter((expense) => (expense.type as string) !== "ADVANCE")
    .reduce((sum, expense) => sum + expense.amount, 0)
  const advanceTotal = expenses
    .filter((expense) => (expense.type as string) === "ADVANCE")
    .reduce((sum, expense) => sum + expense.amount, 0)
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
      advances: advanceTotal,
      advancesOutstanding: advanceTotal,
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

    await user.click(screen.getByRole("button", { name: "Expense" }))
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

  it("requires and saves a custom expense name when Other is selected", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    createExpense.mockResolvedValue({ ok: true })
    render(<ReportBoard data={reportData()} />)

    await user.click(screen.getByRole("button", { name: "Expense" }))
    await user.click(screen.getByRole("button", { name: "Other" }))

    const nameInput = screen.getByLabelText("Expense name")
    const saveButton = screen.getByRole("button", {
      name: "Save expense",
    }) as HTMLButtonElement

    await user.type(screen.getByLabelText("Amount (RWF)"), "2000")
    expect(saveButton.disabled).toBe(true)

    await user.type(nameInput, "Fuel")
    expect(saveButton.disabled).toBe(false)

    await user.click(saveButton)

    expect(createExpense).toHaveBeenCalledWith({
      type: "OTHER",
      customName: "Fuel",
      amount: 2000,
      workerId: undefined,
      note: "",
      occurredOn: today,
    })
    expect(toastSuccess).toHaveBeenCalledWith("Fuel expense logged", {
      description: "2,000 RWF",
    })
  })

  it("displays custom names for Other expenses and falls back to Other when empty", async () => {
    const user = userEvent.setup()
    render(
      <ReportBoard
        data={reportData([
          {
            id: "exp-custom",
            type: "OTHER",
            customName: "Fuel",
            amount: 3000,
            note: "Generator",
            workerId: null,
            occurredOn: today,
            createdAt: `${today}T09:00:00.000Z`,
          },
          {
            id: "exp-fallback",
            type: "OTHER",
            customName: "",
            amount: 1000,
            note: "Misc",
            workerId: null,
            occurredOn: today,
            createdAt: `${today}T09:30:00.000Z`,
          },
        ])}
      />
    )

    expect(screen.getByText("Fuel")).toBeTruthy()
    expect(screen.getByText("Other")).toBeTruthy()

    await user.click(screen.getByRole("button", { name: /Fuel/ }))
    expect(screen.getByRole("dialog", { name: "Fuel" })).toBeTruthy()
  })

  it("hides the Expense action on multi-day ranges while keeping Receipt and WhatsApp", () => {
    const week = lastKigaliDays(7, today)
    render(
      <ReportBoard
        data={reportData([], {
          range: "1w",
          from: week.from,
          to: week.to,
        })}
      />
    )

    expect(screen.queryByRole("button", { name: "Expense" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Log an expense" })).toBeNull()
    expect(screen.getByRole("button", { name: "Receipt" })).toBeTruthy()
    expect(screen.getByRole("link", { name: /WhatsApp/i })).toBeTruthy()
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

  it("does not fetch Custom reports for partial or implausible dates", async () => {
    const from = addKigaliDays(today, -6)
    render(
      <ReportBoard
        data={reportData([], {
          range: "custom",
          from,
          to: today,
        })}
      />
    )

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "0002-12-20" },
    })
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "0020-12-20" },
    })

    await new Promise((resolve) => setTimeout(resolve, 450))
    expect(push).not.toHaveBeenCalled()

    const nextFrom = addKigaliDays(today, -3)
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: nextFrom },
    })

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith(
        `/dashboard/report?range=custom&from=${nextFrom}&to=${today}`
      )
    })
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

describe("ReportBoard summary, money flow, and cars chart", () => {
  it("shows Owner's cut collected, Operating expense, and Net for owners", () => {
    render(
      <ReportBoard
        data={{
          ...reportData(),
          isOwner: true,
          totals: {
            cars: 4,
            cash: 6000,
            mobileMoney: 4000,
            creditCollected: 0,
            remittedCollected: 0,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 2500,
            gross: 20000,
            workerEarnings: 10000,
            ownerCut: 10000,
            ownerCollected: 10000,
            netOwnerProfit: 7500,
          },
        }}
      />
    )

    expect(screen.getByText("Owner's cut collected")).toBeTruthy()
    expect(screen.getByText("10,000 RWF")).toBeTruthy()
    expect(screen.getByText("Operating expense")).toBeTruthy()
    expect(screen.getByText("2,500 RWF")).toBeTruthy()
    expect(screen.getByText("Net")).toBeTruthy()
    expect(screen.getByText("7,500 RWF")).toBeTruthy()
  })

  it("shows Gross and Operating expense without Net or Owner collected for managers", () => {
    render(
      <ReportBoard
        data={{
          ...reportData(),
          isOwner: false,
          totals: {
            cars: 4,
            cash: 6000,
            mobileMoney: 4000,
            creditCollected: 0,
            remittedCollected: 0,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 2500,
            gross: 20000,
            workerEarnings: 10000,
            ownerCut: 10000,
            ownerCollected: 10000,
            netOwnerProfit: 7500,
          },
        }}
      />
    )

    expect(screen.getByText("Gross")).toBeTruthy()
    expect(screen.getByText("20,000 RWF")).toBeTruthy()
    expect(screen.getByText("Operating expense")).toBeTruthy()
    expect(screen.getByText("2,500 RWF")).toBeTruthy()
    expect(screen.queryByText("Owner's cut collected")).toBeNull()
    expect(screen.queryByText("Net")).toBeNull()
    expect(screen.queryByText("Owner collected")).toBeNull()
    expect(screen.queryByText("7,500 RWF")).toBeNull()
  })

  it("collapses Money flow by default and expands it on click", async () => {
    const user = userEvent.setup()
    render(
      <ReportBoard
        data={{
          ...reportData(),
          totals: {
            cars: 2,
            cash: 3000,
            mobileMoney: 0,
            creditCollected: 0,
            remittedCollected: 0,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 500,
            gross: 6000,
            workerEarnings: 3000,
            ownerCut: 3000,
            ownerCollected: 3000,
            netOwnerProfit: 2500,
          },
        }}
      />
    )

    const toggle = screen.getByRole("button", { name: /Money flow/ })
    expect(toggle.getAttribute("aria-expanded")).toBe("false")
    expect(screen.queryByText("Worker earnings")).toBeNull()
    expect(screen.queryByText("Owner cut")).toBeNull()

    await user.click(toggle)
    expect(toggle.getAttribute("aria-expanded")).toBe("true")
    expect(screen.getByText("Worker earnings")).toBeTruthy()
    expect(screen.getByText("Owner cut")).toBeTruthy()
    expect(screen.getByText("Owner collected")).toBeTruthy()
  })

  it("renders the 7-day cars chart on single day and toggles to hourly view", async () => {
    const user = userEvent.setup()
    const dailyCars = Array.from({ length: 7 }, (_, idx) => {
      const date = addKigaliDays(today, idx - 6)
      return {
        date,
        cars: idx === 6 ? 3 : idx === 4 ? 2 : 0,
        gross: idx === 6 ? 9000 : idx === 4 ? 6000 : 0,
      }
    })
    const hourlyCars = [
      { hour: 8, cars: 1, gross: 3000 },
      { hour: 9, cars: 2, gross: 6000 },
      { hour: 10, cars: 0, gross: 0 },
    ]

    render(
      <ReportBoard
        data={{
          ...reportData(),
          dailyCars,
          hourlyCars,
        }}
      />
    )

    expect(screen.getByText("Cars by day")).toBeTruthy()
    expect(screen.getByText(/5 cars · 0\.7\/day avg/)).toBeTruthy()

    const barButtons = screen.getAllByRole("button", { name: /3 cars · 9,000 RWF/ })
    await user.click(barButtons[0]!)
    expect(screen.getByText("3 cars · 9,000 RWF")).toBeTruthy()

    await user.click(screen.getByRole("button", { name: "By hour" }))
    expect(screen.getByText("Cars by hour")).toBeTruthy()
    expect(screen.getByText(/3 cars · 08:00–10:00/)).toBeTruthy()
  })

  it("renders daily chart on 1M range and toggles to weekday averages", async () => {
    const user = userEvent.setup()
    const month = lastKigaliDays(30, today)
    const dailyCars = Array.from({ length: 30 }, (_, idx) => ({
      date: addKigaliDays(month.from, idx),
      cars: idx % 7 === 0 ? 4 : 1,
      gross: (idx % 7 === 0 ? 4 : 1) * 3000,
    }))

    render(
      <ReportBoard
        data={{
          ...reportData([], {
            range: "1m",
            from: month.from,
            to: month.to,
          }),
          dailyCars,
        }}
      />
    )

    expect(screen.getByText("Cars by day")).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Weekday" }))
    expect(screen.getByText("Cars by weekday")).toBeTruthy()
    expect(screen.getByText(/Mon–Sun avg/)).toBeTruthy()
    expect(screen.getByText("Mon")).toBeTruthy()
    expect(screen.getByText("Sun")).toBeTruthy()
  })

  it("opens Pending remittances sheet from the banner and settles a worker", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    settleWorker.mockResolvedValue({ ok: true, data: undefined })

    render(
      <ReportBoard
        data={{
          ...reportData(),
          pendingWorkers: 1,
          pendingCollect: 8000,
          pendingSettlements: [
            {
              workerId: "worker-1",
              workerName: "Eric Niyonsenga",
              date: today,
              cars: 2,
              remittanceOwed: 8000,
              advances: 0,
              counterPayDue: 0,
              net: -8000,
            },
          ],
        }}
      />
    )

    await user.click(
      screen.getByRole("button", { name: /8,000 RWF pending from 1 worker/ })
    )
    expect(screen.getByText("Pending remittances")).toBeTruthy()
    expect(screen.getByText("Eric Niyonsenga")).toBeTruthy()

    await user.click(screen.getByRole("button", { name: "Collect 8,000" }))

    expect(settleWorker).toHaveBeenCalledWith({
      workerId: "worker-1",
      date: today,
    })
    expect(toastSuccess).toHaveBeenCalledWith("Eric Niyonsenga settled", {
      description: "8,000 RWF collected",
    })
  })

  it("renders a WhatsApp share link with a compact monospace table for owners", () => {
    render(
      <ReportBoard
        data={{
          ...reportData([
            {
              id: "exp-1",
              type: "SOAP",
              amount: 1500,
              note: "5L detergent",
              workerId: null,
              occurredOn: today,
              createdAt: `${today}T09:00:00.000Z`,
            },
          ]),
          isOwner: true,
          totals: {
            cars: 3,
            cash: 6000,
            mobileMoney: 3000,
            creditCollected: 0,
            remittedCollected: 0,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 1500,
            gross: 18000,
            workerEarnings: 9000,
            ownerCut: 9000,
            ownerCollected: 9000,
            netOwnerProfit: 7500,
          },
        }}
      />
    )

    const link = screen.getByRole("link", { name: /WhatsApp/i })
    const href = link.getAttribute("href") ?? ""
    expect(href.startsWith("https://wa.me/?text=")).toBe(true)
    expect(link.getAttribute("target")).toBe("_blank")
    expect(link.getAttribute("rel")).toBe("noopener noreferrer")

    const text = new URL(href).searchParams.get("text") ?? ""
    expect(text).toContain("*Oza Pilot Kigali*")
    expect(text).toContain(formatKigaliWeekdayDate(today))
    expect(text).toContain("```")
    expect(text).toMatch(/Cars\s+\|\s+3/)
    expect(text).toMatch(/Owner's cut collected\s+\|\s+9,000 RWF/)
    expect(text).not.toContain("Gross")
    expect(text).toMatch(/Operating expense\s+\|\s+1,500 RWF/)
    expect(text).toMatch(/Net\s+\|\s+7,500 RWF/)
    expect(text).not.toContain("Payments")
    expect(text).not.toContain("By vehicle")
    expect(text).not.toContain("By service")
    expect(text).not.toContain("5L detergent")
  })

  it("encodes the selected past date when sharing a previous day report", () => {
    const yesterday = addKigaliDays(today, -1)
    render(
      <ReportBoard
        data={{
          ...reportData([], { range: "today", from: yesterday, to: yesterday }),
          totals: {
            cars: 2,
            cash: 5000,
            mobileMoney: 0,
            creditCollected: 0,
            remittedCollected: 0,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 0,
            gross: 10000,
            workerEarnings: 5000,
            ownerCut: 5000,
            ownerCollected: 5000,
            netOwnerProfit: 5000,
          },
        }}
      />
    )

    const link = screen.getByRole("link", { name: /WhatsApp/i })
    const text =
      new URL(link.getAttribute("href") ?? "").searchParams.get("text") ?? ""
    expect(text).toContain(formatKigaliWeekdayDate(yesterday))
    expect(text).toMatch(/Owner's cut collected\s+\|\s+5,000 RWF/)
    expect(text).toMatch(/Net\s+\|\s+5,000 RWF/)
  })

  it("omits Net from the WhatsApp share table for managers", () => {
    render(
      <ReportBoard
        data={{
          ...reportData(),
          isOwner: false,
          totals: {
            cars: 4,
            cash: 6000,
            mobileMoney: 4000,
            creditCollected: 0,
            remittedCollected: 0,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 2500,
            gross: 20000,
            workerEarnings: 10000,
            ownerCut: 10000,
            ownerCollected: 10000,
            netOwnerProfit: 7500,
          },
        }}
      />
    )

    const link = screen.getByRole("link", { name: /WhatsApp/i })
    const text =
      new URL(link.getAttribute("href") ?? "").searchParams.get("text") ?? ""
    expect(text).toMatch(/Cars\s+\|\s+4/)
    expect(text).toMatch(/Gross\s+\|\s+20,000 RWF/)
    expect(text).toMatch(/Operating expense\s+\|\s+2,500 RWF/)
    expect(text).not.toContain("Owner's cut collected")
    expect(text).not.toContain("Net")
    expect(text).not.toContain("7,500 RWF")
  })

  it("opens the Receipt preview sheet with owner breakdown and Download PNG/PDF actions on desktop", async () => {
    const user = userEvent.setup()
    render(
      <ReportBoard
        data={{
          ...reportData(),
          isOwner: true,
          totals: {
            cars: 10,
            cash: 28500,
            mobileMoney: 0,
            creditCollected: 0,
            remittedCollected: 8000,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 1000,
            gross: 60000,
            workerEarnings: 23500,
            ownerCut: 36500,
            ownerCollected: 36500,
            netOwnerProfit: 35500,
          },
        }}
      />
    )

    await user.click(screen.getByRole("button", { name: "Receipt" }))

    const dialog = screen.getByRole("dialog", { name: "Receipt" })
    expect(dialog).toBeTruthy()
    expect(dialog.textContent).toContain("DAILY CLOSE REPORT")
    expect(dialog.textContent).toContain("Worker payouts")
    expect(dialog.textContent).toContain("−23,500 RWF")
    expect(dialog.textContent).toContain("Operating expense")
    expect(dialog.textContent).toContain("−1,000 RWF")
    expect(dialog.textContent).toContain("Net profit")
    expect(screen.getByRole("button", { name: "Download PNG" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeTruthy()
  })

  it("shows Share PNG/PDF and Save PNG/PDF inside the Receipt sheet when file sharing is supported", async () => {
    const user = userEvent.setup()
    const originalShare = navigator.share
    const originalCanShare = navigator.canShare
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    })
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: vi.fn().mockReturnValue(true),
    })

    try {
      render(<ReportBoard data={reportData()} />)
      await user.click(screen.getByRole("button", { name: "Receipt" }))

      expect(screen.getByRole("button", { name: "Share PNG" })).toBeTruthy()
      expect(screen.getByRole("button", { name: "Share PDF" })).toBeTruthy()
      expect(screen.getByRole("button", { name: "Save PNG" })).toBeTruthy()
      expect(screen.getByRole("button", { name: "Save PDF" })).toBeTruthy()
    } finally {
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: originalShare,
      })
      Object.defineProperty(navigator, "canShare", {
        configurable: true,
        value: originalCanShare,
      })
    }
  })

  it("hides Owner's cut collected and Net profit inside the Receipt sheet for managers", async () => {
    const user = userEvent.setup()
    render(
      <ReportBoard
        data={{
          ...reportData(),
          isOwner: false,
          totals: {
            cars: 10,
            cash: 28500,
            mobileMoney: 0,
            creditCollected: 0,
            remittedCollected: 8000,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 1000,
            gross: 60000,
            workerEarnings: 23500,
            ownerCut: 36500,
            ownerCollected: 36500,
            netOwnerProfit: 35500,
          },
        }}
      />
    )

    await user.click(screen.getByRole("button", { name: "Receipt" }))

    const dialog = screen.getByRole("dialog", { name: "Receipt" })
    expect(dialog.textContent).toContain("Cars")
    expect(dialog.textContent).toContain("Gross")
    expect(dialog.textContent).toContain("Worker payouts")
    expect(dialog.textContent).toContain("Operating expense")
    expect(dialog.textContent).not.toContain("Owner's cut collected")
    expect(dialog.textContent).not.toContain("Net profit")
    expect(dialog.textContent).not.toContain("35,500 RWF")
    expect(
      screen.queryByRole("switch", { name: /Gross & worker payouts/i })
    ).toBeNull()
  })

  it("lets owners toggle Gross & worker payouts off and persists the preference", async () => {
    const user = userEvent.setup()
    updateReceiptPreferences.mockResolvedValue({ ok: true, data: undefined })

    render(
      <ReportBoard
        data={{
          ...reportData(),
          isOwner: true,
          showReceiptGrossAndPayouts: true,
          totals: {
            cars: 10,
            cash: 28500,
            mobileMoney: 0,
            creditCollected: 0,
            remittedCollected: 8000,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 1000,
            gross: 60000,
            workerEarnings: 23500,
            ownerCut: 36500,
            ownerCollected: 36500,
            netOwnerProfit: 35500,
          },
        }}
      />
    )

    await user.click(screen.getByRole("button", { name: "Receipt" }))
    const dialog = screen.getByRole("dialog", { name: "Receipt" })
    const toggle = screen.getByRole("switch", {
      name: /Gross & worker payouts/i,
    })

    expect(toggle.getAttribute("aria-checked")).toBe("true")
    expect(dialog.textContent).toContain("60,000 RWF")
    expect(dialog.textContent).toContain("Worker payouts")

    await user.click(toggle)

    expect(toggle.getAttribute("aria-checked")).toBe("false")
    expect(dialog.textContent).toContain("Cars")
    expect(dialog.textContent).toContain("Total income")
    expect(dialog.textContent).toContain("Total expense")
    expect(dialog.textContent).toContain("Net profit")
    expect(dialog.textContent).not.toContain("60,000 RWF")
    expect(dialog.textContent).not.toContain("Worker payouts")
    expect(updateReceiptPreferences).toHaveBeenCalledWith({
      showReceiptGrossAndPayouts: false,
    })
  })

  it("reverts the Gross & worker payouts toggle when saving fails", async () => {
    const user = userEvent.setup()
    const toastError = vi.spyOn(toast, "error")
    updateReceiptPreferences.mockResolvedValue({
      ok: false,
      error: "Could not save preference.",
    })

    render(
      <ReportBoard
        data={{
          ...reportData(),
          isOwner: true,
          showReceiptGrossAndPayouts: true,
          totals: {
            cars: 10,
            cash: 28500,
            mobileMoney: 0,
            creditCollected: 0,
            remittedCollected: 8000,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 1000,
            gross: 60000,
            workerEarnings: 23500,
            ownerCut: 36500,
            ownerCollected: 36500,
            netOwnerProfit: 35500,
          },
        }}
      />
    )

    await user.click(screen.getByRole("button", { name: "Receipt" }))
    const dialog = screen.getByRole("dialog", { name: "Receipt" })
    const toggle = screen.getByRole("switch", {
      name: /Gross & worker payouts/i,
    })

    await user.click(toggle)

    await waitFor(() => {
      expect(toggle.getAttribute("aria-checked")).toBe("true")
    })
    expect(dialog.textContent).toContain("60,000 RWF")
    expect(dialog.textContent).toContain("Worker payouts")
    expect(toastError).toHaveBeenCalledWith("Could not save preference.")
  })

  it("starts with Gross & worker payouts hidden when saved preference is false", async () => {
    const user = userEvent.setup()
    render(
      <ReportBoard
        data={{
          ...reportData(),
          isOwner: true,
          showReceiptGrossAndPayouts: false,
          totals: {
            cars: 10,
            cash: 28500,
            mobileMoney: 0,
            creditCollected: 0,
            remittedCollected: 8000,
            pendingRemittances: 0,
            unpaidCounter: 0,
            expenses: 1000,
            gross: 60000,
            workerEarnings: 23500,
            ownerCut: 36500,
            ownerCollected: 36500,
            netOwnerProfit: 35500,
          },
        }}
      />
    )

    await user.click(screen.getByRole("button", { name: "Receipt" }))
    const dialog = screen.getByRole("dialog", { name: "Receipt" })
    const toggle = screen.getByRole("switch", {
      name: /Gross & worker payouts/i,
    })

    expect(toggle.getAttribute("aria-checked")).toBe("false")
    expect(dialog.textContent).not.toContain("60,000 RWF")
    expect(dialog.textContent).not.toContain("Worker payouts")
    expect(dialog.textContent).toContain("Total income")
    expect(dialog.textContent).toContain("Net profit")
  })
})
