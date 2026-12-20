"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { createExpense } from "@/actions/expenses"
import { Badge, Card, Input, Label, Select } from "@/components/ui/field"
import { EXPENSE_LABELS, EXPENSE_TYPES } from "@/lib/constants"
import { formatKigaliDate } from "@/lib/dates"
import { formatRwf } from "@/lib/money"

type ReportData = {
  carWashName: string
  date: string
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
  }[]
}

export function ReportBoard({ data }: { data: ReportData }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const summary = useMemo(() => {
    const lines = [
      `${data.carWashName} — ${formatKigaliDate(`${data.date}T12:00:00+02:00`)}`,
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
  }, [data])

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Daily report</h1>
          <p className="text-sm text-muted-foreground">
            Close the shift and share a clean summary.
          </p>
        </div>
        <form className="flex gap-2">
          <Input
            type="date"
            name="date"
            defaultValue={data.date}
            onChange={(event) => {
              router.push(`/dashboard/report?date=${event.target.value}`)
            }}
          />
        </form>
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
            accent
          />
        ) : null}
      </div>

      <Card>
        <h2 className="font-medium">Category breakdown</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2 font-medium">Category</th>
                <th className="py-2 font-medium">Cars</th>
                <th className="py-2 font-medium">Charged</th>
              </tr>
            </thead>
            <tbody>
              {data.categories.map((category) => (
                <tr key={category.name} className="border-t border-border">
                  <td className="py-2">{category.name}</td>
                  <td className="py-2">{category.cars}</td>
                  <td className="py-2">{formatRwf(category.charged)}</td>
                </tr>
              ))}
              {data.categories.length === 0 ? (
                <tr>
                  <td className="py-3 text-muted-foreground" colSpan={3}>
                    No washes on this date.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">Expenses and advances</h2>
          <Button
            type="button"
            className="min-h-12"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Close" : "Log expense"}
          </Button>
        </div>
        {open ? (
          <form
            className="mt-4 grid gap-3"
            action={async (formData) => {
              const workerId = String(formData.get("workerId") ?? "")
              const result = await createExpense({
                type: String(formData.get("type") ?? "OTHER"),
                amount: Number(formData.get("amount") ?? 0),
                workerId: workerId || undefined,
                note: String(formData.get("note") ?? ""),
                occurredOn: data.date,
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
              <Input id="amount" name="amount" type="number" min={1} required />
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
        <div className="mt-4 flex flex-col gap-2">
          {data.expenses.map((expense) => (
            <div
              key={expense.id}
              className="flex items-center justify-between border-t border-border py-2 text-sm"
            >
              <div>
                <p className="font-medium">{EXPENSE_LABELS[expense.type]}</p>
                <p className="text-muted-foreground">{expense.note || "—"}</p>
              </div>
              <Badge>{formatRwf(expense.amount)}</Badge>
            </div>
          ))}
        </div>
      </Card>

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

function Kpi({
  label,
  value,
  accent = false,
}: {
  label: string
  value: string
  accent?: boolean
}) {
  return (
    <Card>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`mt-1 text-lg font-semibold ${accent ? "text-primary" : ""}`}>
        {value}
      </p>
    </Card>
  )
}
