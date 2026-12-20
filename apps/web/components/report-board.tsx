"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createExpense } from "@/actions/expenses"
import { PageHeader } from "@/components/site-format"
import { Badge, Input, Label, Select } from "@/components/ui/field"
import { EXPENSE_LABELS, EXPENSE_TYPES } from "@/lib/constants"
import {
  addKigaliDays,
  formatKigaliDate,
  formatKigaliPeriod,
  kigaliToday,
  type ReportRange,
} from "@/lib/dates"
import { formatRwf } from "@/lib/money"

type ReportData = {
  carWashName: string
  range: ReportRange
  from: string
  to: string
  isOwner: boolean
  workers: { id: string; name: string }[]
  totals: {
    cars: number
    cash: number
    mobileMoney: number
    pendingRemittances: number
    expenses: number
    netOwnerProfit: number
  }
  categories: { name: string; cars: number; charged: number }[]
  expenses: {
    id: string
    type: keyof typeof EXPENSE_LABELS
    amount: number
    note: string
    workerId: string | null
    occurredOn: string
  }[]
}

const RANGE_CHIPS: { id: ReportRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "1m", label: "1 month" },
  { id: "3m", label: "3 months" },
  { id: "custom", label: "Custom" },
]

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

export function ReportBoard({ data }: { data: ReportData }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const today = kigaliToday()
  const isSingleDay = data.from === data.to
  const periodLabel = formatKigaliPeriod(data.from, data.to)

  useEffect(() => {
    setOpen(false)
    setMessage(null)
    setCopied(false)
  }, [data.range, data.from, data.to])

  const summary = useMemo(() => {
    const lines = [
      `${data.carWashName} — ${periodLabel}`,
      `Cars: ${data.totals.cars}`,
      `Cash: ${formatRwf(data.totals.cash)}`,
      `MoMo/Airtel: ${formatRwf(data.totals.mobileMoney)}`,
      `Pending remittances: ${formatRwf(data.totals.pendingRemittances)}`,
      `Expenses: ${formatRwf(data.totals.expenses)}`,
    ]
    if (data.isOwner) {
      lines.push(`Net owner profit: ${formatRwf(data.totals.netOwnerProfit)}`)
    }
    lines.push("", "Categories:")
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

  function goToCustom(nextFrom: string, nextTo: string) {
    let from = nextFrom || data.from
    let to = nextTo || data.to
    if (from > to) {
      ;[from, to] = [to, from]
    }
    router.push(reportHref("custom", from, to))
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        label="Close"
        title={isSingleDay ? "Daily report" : "Report"}
        description={
          isSingleDay
            ? "Close the shift and share a clean summary."
            : "See cars, collections, and expenses for this period."
        }
      />

      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RANGE_CHIPS.map((chip) => {
            const active = data.range === chip.id
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => goToRange(chip.id)}
                className={cn(
                  "flex min-h-12 items-center justify-center px-3 text-sm font-medium",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-foreground hover:bg-secondary"
                )}
              >
                {chip.label}
              </button>
            )
          })}
        </div>

        {data.range === "today" ? (
          <Input
            type="date"
            name="date"
            max={today}
            value={data.from}
            onChange={(event) => {
              const nextDate = event.target.value
              if (!nextDate) return
              router.push(reportHref("today", nextDate, nextDate, nextDate))
            }}
          />
        ) : null}

        {data.range === "custom" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="from">From</Label>
              <Input
                id="from"
                type="date"
                name="from"
                max={today}
                value={data.from}
                onChange={(event) => {
                  goToCustom(event.target.value, data.to)
                }}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="to">To</Label>
              <Input
                id="to"
                type="date"
                name="to"
                max={today}
                value={data.to}
                onChange={(event) => {
                  goToCustom(data.from, event.target.value)
                }}
              />
            </div>
          </div>
        ) : null}

        <p className="text-sm text-muted-foreground">{periodLabel}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Kpi label="Total cars" value={String(data.totals.cars)} />
        <Kpi label="Cash" value={formatRwf(data.totals.cash)} />
        <Kpi label="MoMo / Airtel" value={formatRwf(data.totals.mobileMoney)} />
        <Kpi
          label="Pending remittances"
          value={formatRwf(data.totals.pendingRemittances)}
        />
        <Kpi label="Expenses" value={formatRwf(data.totals.expenses)} />
        {data.isOwner ? (
          <Kpi
            label="Net owner profit"
            value={formatRwf(data.totals.netOwnerProfit)}
          />
        ) : null}
      </div>

      <div>
        <h2 className="font-medium">Category breakdown</h2>
        <div className="mt-3 flex flex-col gap-px bg-background">
          <div className="grid grid-cols-3 bg-card px-3 py-2 text-sm text-muted-foreground">
            <span>Category</span>
            <span>Cars</span>
            <span>Charged</span>
          </div>
          {data.categories.map((category) => (
            <div
              key={category.name}
              className="grid grid-cols-3 bg-card px-3 py-3 text-sm"
            >
              <span>{category.name}</span>
              <span>{category.cars}</span>
              <span>{formatRwf(category.charged)}</span>
            </div>
          ))}
          {data.categories.length === 0 ? (
            <p className="bg-card px-3 py-3 text-sm text-muted-foreground">
              {isSingleDay ? "No washes on this date." : "No washes in this period."}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">Expenses and advances</h2>
          {isSingleDay ? (
            <Button
              type="button"
              className="min-h-12"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Close" : "Log expense"}
            </Button>
          ) : null}
        </div>
        {isSingleDay && open ? (
          <form
            className="mt-4 grid gap-3"
            action={async (formData) => {
              const workerId = String(formData.get("workerId") ?? "")
              const result = await createExpense({
                type: String(formData.get("type") ?? "OTHER"),
                amount: Number(formData.get("amount") ?? 0),
                workerId: workerId || undefined,
                note: String(formData.get("note") ?? ""),
                occurredOn: data.from,
              })
              setMessage(result.ok ? "Expense logged." : result.error)
              if (result.ok) {
                setOpen(false)
                router.refresh()
              }
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="type">Type</Label>
              <Select id="type" name="type" defaultValue="SOAP">
                {EXPENSE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {EXPENSE_LABELS[type]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="amount">Amount (RWF)</Label>
              <Input
                id="amount"
                name="amount"
                type="number"
                inputMode="numeric"
                min={1}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="workerId">Worker (for advances)</Label>
              <Select id="workerId" name="workerId" defaultValue="">
                <option value="">None</option>
                {data.workers.map((worker) => (
                  <option key={worker.id} value={worker.id}>
                    {worker.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="note">Note</Label>
              <Input id="note" name="note" />
            </div>
            <Button type="submit" className="min-h-12">
              Save expense
            </Button>
          </form>
        ) : null}
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <div className="mt-3 flex flex-col gap-px bg-background">
          {data.expenses.map((expense) => (
            <div
              key={expense.id}
              className="flex items-center justify-between bg-card px-3 py-3 text-sm"
            >
              <div>
                <p className="font-medium">{EXPENSE_LABELS[expense.type]}</p>
                <p className="text-muted-foreground">
                  {isSingleDay
                    ? expense.note || "—"
                    : `${formatKigaliDate(`${expense.occurredOn}T12:00:00+02:00`)}${
                        expense.note ? ` · ${expense.note}` : ""
                      }`}
                </p>
              </div>
              <Badge>{formatRwf(expense.amount)}</Badge>
            </div>
          ))}
        </div>
      </div>

      <Button
        type="button"
        className="min-h-12"
        onClick={async () => {
          await navigator.clipboard.writeText(summary)
          setCopied(true)
        }}
      >
        {copied ? "Copied" : "Copy WhatsApp summary"}
      </Button>
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  )
}
