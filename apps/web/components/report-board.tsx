"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ChevronLeft,
  ChevronRight,
  Share,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createExpense, deleteExpense } from "@/actions/expenses"
import { BottomSheet } from "@/components/bottom-sheet"
import { Input, Label, Select } from "@/components/ui/field"
import { EXPENSE_LABELS } from "@/lib/constants"
import {
  addKigaliDays,
  formatKigaliDate,
  formatKigaliPeriod,
  formatKigaliTime,
  formatKigaliWeekdayDate,
  kigaliToday,
  type ReportRange,
} from "@/lib/dates"
import { formatAmount, formatRwf, parseRwfInput } from "@/lib/money"

type ExpenseType = keyof typeof EXPENSE_LABELS

type ReportExpense = {
  id: string
  type: ExpenseType
  amount: number
  note: string
  workerId: string | null
  occurredOn: string
  createdAt: string
}

type ReportData = {
  carWashName: string
  range: ReportRange
  from: string
  to: string
  isOwner: boolean
  pendingWorkers: number
  pendingCollect: number
  workers: { id: string; name: string }[]
  totals: {
    cars: number
    cash: number
    mobileMoney: number
    pendingRemittances: number
    expenses: number
    gross: number
    workerEarnings: number
    netOwnerProfit: number
  }
  categories: { name: string; cars: number; charged: number }[]
  expenses: ReportExpense[]
}

const RANGE_CHIPS: { id: ReportRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "1m", label: "1M" },
  { id: "3m", label: "3M" },
  { id: "custom", label: "Custom" },
]

const LOG_TYPES: { value: ExpenseType; label: string }[] = [
  { value: "SOAP", label: "Soap" },
  { value: "WATER", label: "Water" },
  { value: "ELECTRICITY", label: "Power" },
  { value: "MAINTENANCE", label: "Repair" },
  { value: "OTHER", label: "Other" },
  { value: "SALARY", label: "Salary" },
  { value: "ADVANCE", label: "Advance" },
]

const EXPENSE_PRESETS = [1000, 2000, 5000, 10000]

const REPORT_EXPENSE_LABELS: Record<ExpenseType, string> = {
  ...EXPENSE_LABELS,
  ELECTRICITY: "Power",
  MAINTENANCE: "Repair",
}

function reportHref(range: ReportRange, from: string, to: string, date?: string) {
  if (range === "1m") return "/dashboard/report?range=1m"
  if (range === "3m") return "/dashboard/report?range=3m"
  if (range === "custom") {
    return `/dashboard/report?range=custom&from=${from}&to=${to}`
  }
  if (date && date !== kigaliToday()) {
    return `/dashboard/report?date=${date}`
  }
  return "/dashboard/report"
}

function expenseDetail(expense: ReportExpense, isSingleDay: boolean) {
  const time = formatKigaliTime(expense.createdAt)
  if (!isSingleDay) {
    const date = formatKigaliDate(`${expense.occurredOn}T12:00:00+02:00`)
    return expense.note ? `${expense.note} · ${date}` : date
  }
  return expense.note ? `${expense.note} · ${time}` : time
}

export function ReportBoard({ data }: { data: ReportData }) {
  const router = useRouter()
  const today = kigaliToday()
  const isSingleDay = data.from === data.to
  const periodLabel = isSingleDay
    ? formatKigaliWeekdayDate(data.from)
    : formatKigaliPeriod(data.from, data.to)
  const [logOpen, setLogOpen] = useState(false)
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [shareLabel, setShareLabel] = useState("Share")

  const selectedExpense =
    data.expenses.find((expense) => expense.id === selectedExpenseId) ?? null
  const maxCharged = Math.max(
    0,
    ...data.categories.map((category) => category.charged)
  )
  const average =
    data.totals.cars > 0
      ? Math.round(data.totals.gross / data.totals.cars)
      : 0
  const pendingAmount =
    data.pendingCollect > 0
      ? data.pendingCollect
      : data.totals.pendingRemittances

  useEffect(() => {
    setLogOpen(false)
    setSelectedExpenseId(null)
    setMessage(null)
    setShareLabel("Share")
  }, [data.range, data.from, data.to])

  const summary = useMemo(() => {
    const lines = [
      `${data.carWashName} — ${periodLabel}`,
      `Cars: ${data.totals.cars}`,
      `Gross: ${formatRwf(data.totals.gross)}`,
      `Cash: ${formatRwf(data.totals.cash)}`,
      `MoMo/Airtel: ${formatRwf(data.totals.mobileMoney)}`,
      `Pending remittances: ${formatRwf(data.totals.pendingRemittances)}`,
      `Worker earnings: ${formatRwf(data.totals.workerEarnings)}`,
      `Expenses: ${formatRwf(data.totals.expenses)}`,
    ]
    if (data.isOwner) {
      lines.push(`Net owner profit: ${formatRwf(data.totals.netOwnerProfit)}`)
    }
    lines.push("", "By vehicle:")
    for (const category of data.categories) {
      lines.push(
        `- ${category.name}: ${category.cars} · ${formatRwf(category.charged)}`
      )
    }
    return lines.join("\n")
  }, [data, periodLabel])

  function goToRange(range: ReportRange) {
    if (range === "custom") {
      const from =
        data.range === "custom" ? data.from : addKigaliDays(today, -29)
      const to = data.range === "custom" ? data.to : today
      router.push(reportHref("custom", from, to))
      return
    }
    if (range === "today") {
      router.push("/dashboard/report")
      return
    }
    router.push(reportHref(range, data.from, data.to))
  }

  function goToDate(nextDate: string) {
    if (!nextDate || nextDate > today) return
    router.push(reportHref("today", nextDate, nextDate, nextDate))
  }

  function goToCustom(nextFrom: string, nextTo: string) {
    let from = nextFrom || data.from
    let to = nextTo || data.to
    if (from > to) {
      ;[from, to] = [to, from]
    }
    router.push(reportHref("custom", from, to))
  }

  async function shareReport() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${data.carWashName} report`,
          text: summary,
        })
        return
      }
      await navigator.clipboard.writeText(summary)
      setShareLabel("Copied")
    } catch {
      await navigator.clipboard.writeText(summary)
      setShareLabel("Copied")
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-[1.75rem] leading-9 font-medium tracking-tight sm:text-[2rem] sm:leading-10">
          {isSingleDay ? "Daily report" : "Report"}
        </h1>
        <button
          type="button"
          onClick={shareReport}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 bg-card px-3 text-sm font-medium dark:bg-secondary"
        >
          <Share className="size-4" aria-hidden="true" />
          {shareLabel}
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1 bg-muted p-1">
        {RANGE_CHIPS.map((chip) => {
          const active = data.range === chip.id
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => goToRange(chip.id)}
              className={cn(
                "min-h-11 px-1 text-sm font-medium",
                active
                  ? "bg-card text-foreground dark:bg-background"
                  : "text-muted-foreground"
              )}
            >
              {chip.label}
            </button>
          )
        })}
      </div>

      {data.range === "today" ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-label="Previous day"
            className="inline-flex size-11 items-center justify-center text-muted-foreground"
            onClick={() => goToDate(addKigaliDays(data.from, -1))}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <p className="text-sm font-medium">{periodLabel}</p>
          <button
            type="button"
            aria-label="Next day"
            disabled={data.from >= today}
            className="inline-flex size-11 items-center justify-center text-muted-foreground disabled:opacity-30"
            onClick={() => goToDate(addKigaliDays(data.from, 1))}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <p className="text-center text-sm font-medium">{periodLabel}</p>
      )}

      {data.range === "custom" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="from">From</Label>
            <Input
              id="from"
              type="date"
              max={today}
              value={data.from}
              onChange={(event) => goToCustom(event.target.value, data.to)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="to">To</Label>
            <Input
              id="to"
              type="date"
              max={today}
              value={data.to}
              onChange={(event) => goToCustom(data.from, event.target.value)}
            />
          </div>
        </div>
      ) : null}

      {data.isOwner ? (
        <div className="bg-card px-4 py-4 dark:bg-secondary">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Net owner profit
          </p>
          <p className="mt-1 text-[2rem] leading-10 font-semibold tracking-tight">
            {formatRwf(data.totals.netOwnerProfit)}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {formatRwf(data.totals.gross)} gross · {data.totals.cars}{" "}
            {data.totals.cars === 1 ? "car" : "cars"} · {formatRwf(average)} avg
          </p>
        </div>
      ) : null}

      {pendingAmount > 0 ? (
        <Link
          href="/dashboard/workers"
          className="flex min-h-12 items-center justify-between gap-3 bg-card px-4 py-3 text-sm dark:bg-secondary"
        >
          <span className="inline-flex items-center gap-2">
            <span className="size-2 bg-foreground" aria-hidden="true" />
            {formatRwf(pendingAmount)} pending
            {data.pendingWorkers > 0
              ? ` from ${data.pendingWorkers} ${
                  data.pendingWorkers === 1 ? "worker" : "workers"
                }`
              : " remittances"}
          </span>
          <ChevronRight
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
        </Link>
      ) : null}

      {message ? <p className="text-sm">{message}</p> : null}

      <section className="grid gap-2">
        <h2 className="text-sm text-muted-foreground">Money flow</h2>
        <div className="overflow-hidden bg-card dark:bg-secondary">
          <MoneyRow label="Cash collected" value={formatRwf(data.totals.cash)} />
          <MoneyRow
            label="MoMo / Airtel"
            value={formatRwf(data.totals.mobileMoney)}
          />
          <MoneyRow
            label="Pending remittances"
            value={formatRwf(data.totals.pendingRemittances)}
          />
          <MoneyRow
            label="Worker earnings"
            value={formatRwf(data.totals.workerEarnings)}
          />
          <MoneyRow
            label="Expenses"
            value={`- ${formatRwf(data.totals.expenses)}`}
          />
        </div>
      </section>

      <section className="grid gap-2">
        <h2 className="text-sm text-muted-foreground">By vehicle</h2>
        <div className="overflow-hidden bg-card dark:bg-secondary">
          {data.categories.map((category, index) => (
            <div
              key={category.name}
              className={cn("px-4 py-3", index > 0 ? "border-t border-border" : "")}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">
                  {category.name} · {category.cars}{" "}
                  {category.cars === 1 ? "car" : "cars"}
                </p>
                <p className="font-medium">{formatRwf(category.charged)}</p>
              </div>
              <div className="mt-2 h-1.5 bg-muted">
                <div
                  className="h-full bg-foreground"
                  style={{
                    width: `${
                      maxCharged > 0
                        ? Math.max(8, (category.charged / maxCharged) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          ))}
          {data.categories.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">
              {isSingleDay
                ? "No washes on this date."
                : "No washes in this period."}
            </p>
          ) : null}
        </div>
      </section>

      <section className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm text-muted-foreground">Expenses</h2>
          {isSingleDay ? (
            <button
              type="button"
              onClick={() => setLogOpen(true)}
              className="inline-flex min-h-9 items-center bg-card px-3 text-sm font-medium dark:bg-secondary"
            >
              + Log
            </button>
          ) : null}
        </div>
        <div className="overflow-hidden bg-card dark:bg-secondary">
          {data.expenses.map((expense, index) => (
            <button
              key={expense.id}
              type="button"
              onClick={() => setSelectedExpenseId(expense.id)}
              className={cn(
                "flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left",
                index > 0 ? "border-t border-border" : ""
              )}
            >
              <span className="min-w-0">
                <span className="block font-medium">
                  {REPORT_EXPENSE_LABELS[expense.type]}
                </span>
                <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                  {expenseDetail(expense, isSingleDay)}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-medium">
                  - {formatRwf(expense.amount)}
                </span>
                <ChevronRight
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}
          {data.expenses.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {isSingleDay
                ? data.from === today
                  ? "No expenses logged today."
                  : "No expenses logged on this date."
                : "No expenses in this period."}
            </p>
          ) : null}
        </div>
      </section>

      <LogExpenseSheet
        open={logOpen}
        workers={data.workers}
        occurredOn={data.from}
        onClose={() => setLogOpen(false)}
        onSaved={() => {
          setLogOpen(false)
          setMessage("Expense logged.")
          router.refresh()
        }}
        onError={setMessage}
      />

      <ExpenseDetailSheet
        expense={selectedExpense}
        workerName={
          data.workers.find((worker) => worker.id === selectedExpense?.workerId)
            ?.name
        }
        onClose={() => setSelectedExpenseId(null)}
        onDeleted={() => {
          setSelectedExpenseId(null)
          setMessage("Expense deleted.")
          router.refresh()
        }}
        onError={setMessage}
      />
    </div>
  )
}

function MoneyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 first:border-t-0">
      <p>{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  )
}

function LogExpenseSheet({
  open,
  workers,
  occurredOn,
  onClose,
  onSaved,
  onError,
}: {
  open: boolean
  workers: { id: string; name: string }[]
  occurredOn: string
  onClose: () => void
  onSaved: () => void
  onError: (message: string) => void
}) {
  const [type, setType] = useState<ExpenseType>("SOAP")
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [workerId, setWorkerId] = useState("")
  const [pending, setPending] = useState(false)
  const parsedAmount = parseRwfInput(amount)

  useEffect(() => {
    if (!open) return
    setType("SOAP")
    setAmount("")
    setNote("")
    setWorkerId("")
  }, [open])

  async function save() {
    if (parsedAmount <= 0) return
    setPending(true)
    const result = await createExpense({
      type,
      amount: parsedAmount,
      workerId: type === "ADVANCE" ? workerId || undefined : undefined,
      note,
      occurredOn,
    })
    setPending(false)
    if (!result.ok) {
      onError(result.error)
      return
    }
    onSaved()
  }

  return (
    <BottomSheet
      open={open}
      title="Log expense"
      actionLabel="Close"
      onAction={onClose}
      onClose={onClose}
      footer={
        <Button
          type="button"
          className="min-h-12 w-full text-base"
          disabled={pending || parsedAmount <= 0}
          onClick={save}
        >
          Save expense
        </Button>
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          {LOG_TYPES.map((option) => {
            const selected = type === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setType(option.value)}
                className={cn(
                  "min-h-10 px-3 text-sm font-medium",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                )}
              >
                {option.label}
              </button>
            )
          })}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="expense-amount">Amount (RWF)</Label>
          <Input
            id="expense-amount"
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <div className="grid grid-cols-4 gap-2">
          {EXPENSE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(String(parsedAmount + preset))}
              className="min-h-11 bg-muted text-sm font-medium"
            >
              +{formatAmount(preset)}
            </button>
          ))}
        </div>
        {type === "ADVANCE" ? (
          <div className="grid gap-2">
            <Label htmlFor="expense-worker">Worker</Label>
            <Select
              id="expense-worker"
              value={workerId}
              onChange={(event) => setWorkerId(event.target.value)}
            >
              <option value="">Choose worker</option>
              {workers.map((worker) => (
                <option key={worker.id} value={worker.id}>
                  {worker.name}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        <div className="grid gap-2">
          <Label htmlFor="expense-note">Note (optional)</Label>
          <Input
            id="expense-note"
            value={note}
            placeholder="e.g. 5L car wash detergent"
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      </div>
    </BottomSheet>
  )
}

function ExpenseDetailSheet({
  expense,
  workerName,
  onClose,
  onDeleted,
  onError,
}: {
  expense: ReportExpense | null
  workerName?: string
  onClose: () => void
  onDeleted: () => void
  onError: (message: string) => void
}) {
  const [pending, setPending] = useState(false)

  async function remove() {
    if (!expense) return
    setPending(true)
    const result = await deleteExpense({ expenseId: expense.id })
    setPending(false)
    if (!result.ok) {
      onError(result.error)
      return
    }
    onDeleted()
  }

  return (
    <BottomSheet
      open={expense != null}
      title={expense ? REPORT_EXPENSE_LABELS[expense.type] : "Expense"}
      actionLabel="Close"
      onAction={onClose}
      onClose={onClose}
    >
      {expense ? (
        <div className="grid gap-4">
          <div className="overflow-hidden bg-muted">
            <div className="flex items-center justify-between gap-3 px-3 py-3">
              <p className="text-sm text-muted-foreground">Amount</p>
              <p className="font-medium">- {formatRwf(expense.amount)}</p>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
              <p className="text-sm text-muted-foreground">Note</p>
              <p className="font-medium">{expense.note || "—"}</p>
            </div>
            {workerName ? (
              <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
                <p className="text-sm text-muted-foreground">Worker</p>
                <p className="font-medium">{workerName}</p>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
              <p className="text-sm text-muted-foreground">Logged</p>
              <p className="font-medium">{formatKigaliTime(expense.createdAt)}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={remove}
            className="min-h-12 w-full bg-[#f8d7da] text-sm font-medium text-[#b42318] disabled:opacity-50 dark:bg-red-950 dark:text-red-300"
          >
            Delete expense
          </button>
        </div>
      ) : null}
    </BottomSheet>
  )
}
