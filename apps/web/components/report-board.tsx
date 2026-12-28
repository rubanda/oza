"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronDown, ChevronLeft, ChevronRight, Share } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createExpense, deleteExpense } from "@/actions/expenses"
import { settleWorker } from "@/actions/workers"
import { BottomSheet } from "@/components/bottom-sheet"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ReportCarsChart } from "@/components/report-cars-chart"
import { Input, Label, Select } from "@/components/ui/field"
import { EXPENSE_LABELS } from "@/lib/constants"
import {
  addKigaliDays,
  customRangeBounds,
  formatKigaliDate,
  formatKigaliMonthDay,
  formatKigaliPeriod,
  formatKigaliShortWeekday,
  formatKigaliTime,
  formatKigaliWeekdayDate,
  isReportDateInput,
  kigaliToday,
  resolveReportRange,
  type ReportRange,
} from "@/lib/dates"
import { formatAmount, formatRwf, parseRwfInput } from "@/lib/money"
import type {
  ReportDailyPoint,
  ReportHourlyPoint,
  ReportPendingWorker,
  ReportServiceSummary,
} from "@/lib/report"
import { statusDotClass, statusTextClass } from "@/lib/status"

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
  pendingSettlements?: ReportPendingWorker[]
  workers: { id: string; name: string }[]
  totals: {
    cars: number
    cash: number
    mobileMoney: number
    creditCollected: number
    remittedCollected: number
    pendingRemittances: number
    unpaidCounter: number
    expenses: number
    gross: number
    workerEarnings: number
    ownerCut: number
    ownerCollected: number
    netOwnerProfit: number
  }
  categories: { name: string; cars: number; charged: number }[]
  services?: ReportServiceSummary
  dailyCars?: ReportDailyPoint[]
  hourlyCars?: ReportHourlyPoint[]
  expenses: ReportExpense[]
}

const EMPTY_SERVICES: ReportServiceSummary = {
  wash: { cars: 0, charged: 0 },
  cleaning: { cars: 0, charged: 0 },
  simonize: { cars: 0, revenue: 0 },
}

const RANGE_CHIPS: { id: ReportRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "1w", label: "1W" },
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

function reportHref(
  range: ReportRange,
  from: string,
  to: string,
  date?: string
) {
  if (range === "1w") return "/dashboard/report?range=1w"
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

function reportRangeKey(range: ReportRange, from: string, to: string) {
  return `${range}|${from}|${to}`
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
  const serverKey = reportRangeKey(data.range, data.from, data.to)
  const [requestedKey, setRequestedKey] = useState(serverKey)
  const [snapshot, setSnapshot] = useState(data)
  const [isPending, startTransition] = useTransition()
  const [logOpen, setLogOpen] = useState(false)
  const [pendingOpen, setPendingOpen] = useState(false)
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(
    null
  )
  const [moneyFlowOpen, setMoneyFlowOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [shareLabel, setShareLabel] = useState("Share")
  const [draftFrom, setDraftFrom] = useState(data.from)
  const [draftTo, setDraftTo] = useState(data.to)

  useEffect(() => {
    function syncFromHistory() {
      const params = new URLSearchParams(window.location.search)
      const resolved = resolveReportRange({
        range: params.get("range") ?? undefined,
        date: params.get("date") ?? undefined,
        from: params.get("from") ?? undefined,
        to: params.get("to") ?? undefined,
      })
      setRequestedKey(
        reportRangeKey(resolved.range, resolved.from, resolved.to)
      )
    }

    window.addEventListener("popstate", syncFromHistory)
    return () => window.removeEventListener("popstate", syncFromHistory)
  }, [])

  useEffect(() => {
    if (serverKey === requestedKey) {
      setSnapshot(data)
    }
  }, [data, requestedKey, serverKey])

  const view = serverKey === requestedKey ? data : snapshot
  const services = view.services ?? EMPTY_SERVICES
  const dailyCars = view.dailyCars ?? []
  const hourlyCars = view.hourlyCars ?? []
  const pendingSettlements = view.pendingSettlements ?? []
  const loading =
    isPending ||
    serverKey !== requestedKey ||
    reportRangeKey(view.range, view.from, view.to) !== requestedKey
  const requestedRange = (requestedKey.split("|")[0] ??
    view.range) as ReportRange
  const requestedFrom = requestedKey.split("|")[1] ?? view.from
  const requestedTo = requestedKey.split("|")[2] ?? view.to

  useEffect(() => {
    setDraftFrom(requestedFrom)
    setDraftTo(requestedTo)
  }, [requestedFrom, requestedTo])

  useEffect(() => {
    if (requestedRange !== "custom") return
    if (
      !isReportDateInput(draftFrom, today) ||
      !isReportDateInput(draftTo, today)
    ) {
      return
    }
    if (draftFrom === requestedFrom && draftTo === requestedTo) return

    const handle = window.setTimeout(() => {
      goToCustom(draftFrom, draftTo)
    }, 350)
    return () => window.clearTimeout(handle)
  }, [
    draftFrom,
    draftTo,
    requestedFrom,
    requestedRange,
    requestedTo,
    today,
  ])

  const isSingleDay = view.from === view.to
  const periodLabel = isSingleDay
    ? formatKigaliWeekdayDate(view.from)
    : formatKigaliPeriod(view.from, view.to)

  const selectedExpense =
    view.expenses.find((expense) => expense.id === selectedExpenseId) ?? null
    const maxServiceCharged = Math.max(
    0,
    services.wash.charged,
    services.cleaning.charged,
    services.simonize.revenue
  )
  const maxCharged = Math.max(
    0,
    ...view.categories.map((category) => category.charged)
  )
  const average =
    view.totals.cars > 0 ? Math.round(view.totals.gross / view.totals.cars) : 0
  const pendingAmount =
    view.pendingCollect > 0
      ? view.pendingCollect
      : view.totals.pendingRemittances
  const workersHref =
    isSingleDay && view.from !== today
      ? `/dashboard/workers?date=${view.from}`
      : "/dashboard/workers"

  useEffect(() => {
    setLogOpen(false)
    setPendingOpen(false)
    setSelectedExpenseId(null)
    setMessage(null)
    setShareLabel("Share")
  }, [view.range, view.from, view.to])

  const summary = useMemo(() => {
    const lines = [
      `${view.carWashName} — ${periodLabel}`,
      ...(view.isOwner
        ? [
            `Total income: ${formatRwf(view.totals.ownerCollected)}`,
            `Total expense: ${formatRwf(view.totals.expenses)}`,
            `Net: ${formatRwf(view.totals.netOwnerProfit)}`,
            `Cars: ${view.totals.cars}`,
            `Gross: ${formatRwf(view.totals.gross)}`,
          ]
        : [
            `Gross: ${formatRwf(view.totals.gross)}`,
            `Total expense: ${formatRwf(view.totals.expenses)}`,
            `Cars: ${view.totals.cars}`,
          ]),
      `Worker earnings: ${formatRwf(view.totals.workerEarnings)}`,
      `Owner cut: ${formatRwf(view.totals.ownerCut)}`,
      `Cash: ${formatRwf(view.totals.cash)}`,
      `MoMo/Airtel: ${formatRwf(view.totals.mobileMoney)}`,
      ...(view.totals.creditCollected > 0
        ? [`Credit: ${formatRwf(view.totals.creditCollected)}`]
        : []),
      ...(view.totals.remittedCollected > 0
        ? [`Remitted: ${formatRwf(view.totals.remittedCollected)}`]
        : []),
      ...(view.totals.unpaidCounter > 0
        ? [`Unpaid at counter: ${formatRwf(view.totals.unpaidCounter)}`]
        : []),
      `Pending remittances: ${formatRwf(view.totals.pendingRemittances)}`,
    ]
    lines.push("", "By vehicle:")
    for (const category of view.categories) {
      lines.push(
        `- ${category.name}: ${category.cars} · ${formatRwf(category.charged)}`
      )
    }
    lines.push(
      "",
      "By service:",
      `- Wash: ${services.wash.cars} · ${formatRwf(services.wash.charged)}`,
      `- Cleaning: ${services.cleaning.cars} · ${formatRwf(services.cleaning.charged)}`,
      `- Simonize add-on: ${services.simonize.cars} · +${formatRwf(services.simonize.revenue)}`
    )
    return lines.join("\n")
  }, [view, periodLabel, services])

  function navigate(href: string, key: string) {
    setRequestedKey(key)
    startTransition(() => {
      router.push(href)
    })
  }

  function goToRange(range: ReportRange) {
    if (range === "custom") {
      const bounds = customRangeBounds(view.range, view.from, view.to, today)
      navigate(
        reportHref("custom", bounds.from, bounds.to),
        reportRangeKey("custom", bounds.from, bounds.to)
      )
      return
    }
    if (range === "today") {
      navigate("/dashboard/report", reportRangeKey("today", today, today))
      return
    }
    const resolved = resolveReportRange({ range })
    navigate(
      reportHref(range, resolved.from, resolved.to),
      reportRangeKey(range, resolved.from, resolved.to)
    )
  }

  function goToDate(nextDate: string) {
    if (!nextDate || nextDate > today) return
    navigate(
      reportHref("today", nextDate, nextDate, nextDate),
      reportRangeKey("today", nextDate, nextDate)
    )
  }

  function goToCustom(nextFrom: string, nextTo: string) {
    let from = nextFrom || view.from
    let to = nextTo || view.to
    if (from > to) {
      ;[from, to] = [to, from]
    }
    navigate(reportHref("custom", from, to), reportRangeKey("custom", from, to))
  }

  async function shareReport() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${view.carWashName} report`,
          text: summary,
        })
        return
      }
      await navigator.clipboard.writeText(summary)
      setShareLabel("Copied")
      toast.success("Report copied to clipboard")
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return
      }
      try {
        await navigator.clipboard.writeText(summary)
        setShareLabel("Copied")
        toast.success("Report copied to clipboard")
      } catch {
        toast.error("Could not copy report.")
      }
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 pb-6 md:pb-0">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-[1.75rem] leading-9 font-medium tracking-tight sm:text-[2rem] sm:leading-10">
          {requestedRange === "today" ? "Daily report" : "Report"}
        </h1>
        <button
          type="button"
          onClick={shareReport}
          disabled={loading}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 bg-card px-3 text-sm font-medium disabled:opacity-50 dark:bg-secondary"
        >
          <Share className="size-4" aria-hidden="true" />
          {shareLabel}
        </button>
      </div>

      <div className="grid grid-cols-5 gap-1 bg-muted p-1">
        {RANGE_CHIPS.map((chip) => {
          const active = requestedRange === chip.id
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => goToRange(chip.id)}
              className={cn(
                "min-h-12 px-0.5 text-xs font-medium sm:px-1 sm:text-sm",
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

      {requestedRange === "today" ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-label="Previous day"
            className="inline-flex size-11 items-center justify-center text-muted-foreground"
            onClick={() => goToDate(addKigaliDays(requestedFrom, -1))}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <p className="text-sm font-medium">
            {formatKigaliWeekdayDate(requestedFrom)}
          </p>
          <button
            type="button"
            aria-label="Next day"
            disabled={requestedFrom >= today}
            className="inline-flex size-11 items-center justify-center text-muted-foreground disabled:opacity-30"
            onClick={() => goToDate(addKigaliDays(requestedFrom, 1))}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <p className="text-center text-sm font-medium">
          {formatKigaliPeriod(requestedFrom, requestedTo)}
        </p>
      )}

      {requestedRange === "custom" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="from">From</Label>
            <Input
              id="from"
              type="date"
              max={today}
              value={draftFrom}
              onChange={(event) => setDraftFrom(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="to">To</Label>
            <Input
              id="to"
              type="date"
              max={today}
              value={draftTo}
              onChange={(event) => setDraftTo(event.target.value)}
            />
          </div>
        </div>
      ) : null}

      <div
        className={cn("grid gap-5", loading ? "opacity-60" : "")}
        aria-busy={loading}
        aria-live="polite"
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading report…</p>
        ) : null}

        {view.isOwner ? (
          <div className="bg-card dark:bg-secondary">
            <div className="grid grid-cols-2 sm:grid-cols-3">
              <div className="border-r border-border px-4 py-4">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Total income
                </p>
                {loading ? (
                  <div className="mt-2 h-7 w-28 animate-pulse bg-muted" />
                ) : (
                  <p className="mt-1 text-lg leading-7 font-semibold tracking-tight tabular-nums sm:text-xl">
                    {formatRwf(view.totals.ownerCollected)}
                  </p>
                )}
              </div>
              <div className="px-4 py-4 sm:border-r sm:border-border">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Total expense
                </p>
                {loading ? (
                  <div className="mt-2 h-7 w-28 animate-pulse bg-muted" />
                ) : (
                  <p className="mt-1 text-lg leading-7 font-semibold tracking-tight tabular-nums sm:text-xl">
                    {formatRwf(view.totals.expenses)}
                  </p>
                )}
              </div>
              <div className="col-span-2 border-t border-border px-4 py-4 sm:col-span-1 sm:border-t-0">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Net
                </p>
                {loading ? (
                  <div className="mt-2 h-8 w-36 animate-pulse bg-muted" />
                ) : (
                  <p
                    className={cn(
                      "mt-1 text-[1.75rem] leading-8 font-semibold tracking-tight tabular-nums sm:text-2xl",
                      view.totals.netOwnerProfit < 0 &&
                        statusTextClass("danger")
                    )}
                  >
                    {formatRwf(view.totals.netOwnerProfit)}
                  </p>
                )}
              </div>
            </div>
            <div className="border-t border-border px-4 py-2.5 text-sm text-muted-foreground tabular-nums">
              {loading ? (
                <div className="h-4 w-56 animate-pulse bg-muted" />
              ) : (
                <p>
                  {view.totals.cars} {view.totals.cars === 1 ? "car" : "cars"} ·{" "}
                  {formatRwf(view.totals.gross)} gross · {formatRwf(average)}{" "}
                  avg
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-card dark:bg-secondary">
            <div className="grid grid-cols-2 divide-x divide-border">
              <div className="px-4 py-4">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Gross
                </p>
                {loading ? (
                  <div className="mt-2 h-7 w-28 animate-pulse bg-muted" />
                ) : (
                  <p className="mt-1 text-lg leading-7 font-semibold tracking-tight tabular-nums sm:text-xl">
                    {formatRwf(view.totals.gross)}
                  </p>
                )}
              </div>
              <div className="px-4 py-4">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Total expense
                </p>
                {loading ? (
                  <div className="mt-2 h-7 w-28 animate-pulse bg-muted" />
                ) : (
                  <p className="mt-1 text-lg leading-7 font-semibold tracking-tight tabular-nums sm:text-xl">
                    {formatRwf(view.totals.expenses)}
                  </p>
                )}
              </div>
            </div>
            <div className="border-t border-border px-4 py-2.5 text-sm text-muted-foreground tabular-nums">
              {loading ? (
                <div className="h-4 w-44 animate-pulse bg-muted" />
              ) : (
                <p>
                  {view.totals.cars} {view.totals.cars === 1 ? "car" : "cars"} ·{" "}
                  {formatRwf(average)} avg
                </p>
              )}
            </div>
          </div>
        )}

        {!loading && pendingAmount > 0 ? (
          pendingSettlements.length > 0 ? (
            <button
              type="button"
              onClick={() => setPendingOpen(true)}
              className="flex min-h-12 w-full items-center justify-between gap-3 bg-card px-4 py-3 text-left text-sm dark:bg-secondary"
            >
              <span className="inline-flex items-center gap-2">
                <span
                  className={cn(
                    "size-2 shrink-0",
                    statusDotClass("warning")
                  )}
                  aria-hidden="true"
                />
                <span
                  className={cn("font-medium", statusTextClass("warning"))}
                >
                  {formatRwf(pendingAmount)} pending
                  {view.pendingWorkers > 0
                    ? ` from ${view.pendingWorkers} ${
                        view.pendingWorkers === 1 ? "worker" : "workers"
                      }`
                    : " remittances"}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                Settle
                <ChevronRight className="size-4" aria-hidden="true" />
              </span>
            </button>
          ) : (
            <Link
              href={workersHref}
              className="flex min-h-12 items-center justify-between gap-3 bg-card px-4 py-3 text-sm dark:bg-secondary"
            >
              <span className="inline-flex items-center gap-2">
                <span
                  className={cn(
                    "size-2 shrink-0",
                    statusDotClass("warning")
                  )}
                  aria-hidden="true"
                />
                <span
                  className={cn("font-medium", statusTextClass("warning"))}
                >
                  {formatRwf(pendingAmount)} pending
                  {view.pendingWorkers > 0
                    ? ` from ${view.pendingWorkers} ${
                        view.pendingWorkers === 1 ? "worker" : "workers"
                      }`
                    : " remittances"}
                </span>
              </span>
              <ChevronRight
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          )
        ) : null}

        {message ? (
          <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
            {message}
          </p>
        ) : null}

        <ReportCarsChart
          dailyCars={dailyCars}
          hourlyCars={hourlyCars}
          isSingleDay={isSingleDay}
          selectedDate={view.from}
          loading={loading}
        />

        <section className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm text-muted-foreground">Expenses</h2>
            {isSingleDay && !loading ? (
              <button
                type="button"
                onClick={() => setLogOpen(true)}
                className="inline-flex min-h-12 items-center bg-card px-3 text-sm font-medium dark:bg-secondary"
              >
                + Log
              </button>
            ) : null}
          </div>
          <div className="overflow-hidden bg-card dark:bg-secondary">
            {loading ? (
              <>
                <SkeletonRow />
                <SkeletonRow />
              </>
            ) : (
              <>
                {view.expenses.map((expense, index) => (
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
                      <span className="text-sm font-medium tabular-nums">
                        - {formatRwf(expense.amount)}
                      </span>
                      <ChevronRight
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                ))}
                {view.expenses.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                    {isSingleDay
                      ? view.from === today
                        ? "No expenses logged today."
                        : "No expenses logged on this date."
                      : "No expenses in this period."}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </section>

        <section className="grid gap-2">
          <h2 className="text-sm text-muted-foreground">By vehicle</h2>
          <div className="overflow-hidden bg-card dark:bg-secondary">
            {loading ? (
              <>
                <SkeletonRow />
                <SkeletonRow />
              </>
            ) : (
              <>
                {view.categories.map((category, index) => (
                  <div
                    key={category.name}
                    className={cn(
                      "px-4 py-3",
                      index > 0 ? "border-t border-border" : ""
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">
                        {category.name} · {category.cars}{" "}
                        {category.cars === 1 ? "car" : "cars"}
                      </p>
                      <p className="font-medium tabular-nums">
                        {formatRwf(category.charged)}
                      </p>
                    </div>
                    <div className="mt-2 h-1.5 bg-muted">
                      <div
                        className="h-full bg-foreground"
                        style={{
                          width: `${
                            maxCharged > 0
                              ? Math.max(
                                  8,
                                  (category.charged / maxCharged) * 100
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
                {view.categories.length === 0 ? (
                  <p className="px-4 py-4 text-sm text-muted-foreground">
                    {isSingleDay
                      ? "No washes on this date."
                      : "No washes in this period."}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </section>

        <section className="grid gap-2">
          <h2 className="text-sm text-muted-foreground">By service</h2>
          <div className="overflow-hidden bg-card dark:bg-secondary">
            {loading ? (
              <>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </>
            ) : (
              <>
                {[
                  {
                    label: "Wash",
                    cars: services.wash.cars,
                    amount: services.wash.charged,
                    display: formatRwf(services.wash.charged),
                  },
                  {
                    label: "Cleaning",
                    cars: services.cleaning.cars,
                    amount: services.cleaning.charged,
                    display: formatRwf(services.cleaning.charged),
                  },
                  {
                    label: "Simonize add-on",
                    cars: services.simonize.cars,
                    amount: services.simonize.revenue,
                    display: `+ ${formatRwf(services.simonize.revenue)}`,
                  },
                ].map((service, index) => (
                  <div
                    key={service.label}
                    className={cn(
                      "px-4 py-3",
                      index > 0 ? "border-t border-border" : ""
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">
                        {service.label} · {service.cars}{" "}
                        {service.cars === 1 ? "car" : "cars"}
                      </p>
                      <p className="font-medium tabular-nums">
                        {service.display}
                      </p>
                    </div>
                    {service.amount > 0 ? (
                      <div className="mt-2 h-1.5 bg-muted">
                        <div
                          className="h-full bg-foreground"
                          style={{
                            width: `${
                              maxServiceCharged > 0
                                ? Math.max(
                                    8,
                                    (service.amount / maxServiceCharged) * 100
                                  )
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    ) : null}
                  </div>
                ))}
              </>
            )}
          </div>
        </section>

        <section className="overflow-hidden bg-card dark:bg-secondary">
          <button
            type="button"
            aria-expanded={moneyFlowOpen}
            aria-controls="report-money-flow"
            onClick={() => setMoneyFlowOpen((open) => !open)}
            className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <span className="text-sm font-medium">Money flow</span>
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              {moneyFlowOpen ? "Hide" : "Breakdown"}
              <ChevronDown
                className={cn(
                  "size-4 transition-transform duration-150",
                  moneyFlowOpen ? "rotate-180" : ""
                )}
                aria-hidden="true"
              />
            </span>
          </button>
          {moneyFlowOpen ? (
            <div id="report-money-flow" className="border-t border-border">
              {loading ? (
                <>
                  <SkeletonRow />
                  <SkeletonRow />
                  <SkeletonRow />
                  <SkeletonRow />
                  <SkeletonRow />
                  <SkeletonRow />
                </>
              ) : (
                <>
                  <MoneyRow
                    label="Gross"
                    value={formatRwf(view.totals.gross)}
                  />
                  <MoneyRow
                    label="Worker earnings"
                    value={formatRwf(view.totals.workerEarnings)}
                  />
                  <MoneyRow
                    label="Owner cut"
                    value={formatRwf(view.totals.ownerCut)}
                  />
                  {view.isOwner ? (
                    <MoneyRow
                      label="Owner collected"
                      value={formatRwf(view.totals.ownerCollected)}
                    />
                  ) : null}
                  {view.isOwner ? (
                    <>
                      <MoneyRow
                        label="Cash collected"
                        value={formatRwf(view.totals.cash)}
                        indent
                      />
                      <MoneyRow
                        label="MoMo / Airtel"
                        value={formatRwf(view.totals.mobileMoney)}
                        indent
                      />
                      {view.totals.creditCollected > 0 ? (
                        <MoneyRow
                          label="Credit collected"
                          value={formatRwf(view.totals.creditCollected)}
                          indent
                        />
                      ) : null}
                      {view.totals.remittedCollected > 0 ? (
                        <MoneyRow
                          label="Remitted"
                          value={formatRwf(view.totals.remittedCollected)}
                          indent
                        />
                      ) : null}
                    </>
                  ) : (
                    <>
                      <MoneyRow
                        label="Cash collected"
                        value={formatRwf(view.totals.cash)}
                      />
                      <MoneyRow
                        label="MoMo / Airtel"
                        value={formatRwf(view.totals.mobileMoney)}
                      />
                    </>
                  )}
                  <MoneyRow
                    label="Pending remittances"
                    value={formatRwf(view.totals.pendingRemittances)}
                    valueClassName={
                      view.totals.pendingRemittances > 0
                        ? statusTextClass("warning")
                        : undefined
                    }
                  />
                  {view.totals.unpaidCounter > 0 ? (
                    <MoneyRow
                      label="Unpaid at counter"
                      value={formatRwf(view.totals.unpaidCounter)}
                      valueClassName={statusTextClass("warning")}
                    />
                  ) : null}
                  <MoneyRow
                    label="Expenses"
                    value={`- ${formatRwf(view.totals.expenses)}`}
                  />
                </>
              )}
            </div>
          ) : null}
        </section>
      </div>

      <LogExpenseSheet
        open={logOpen}
        workers={view.workers}
        occurredOn={view.from}
        onClose={() => setLogOpen(false)}
        onSaved={() => {
          setLogOpen(false)
          setMessage(null)
        }}
        onError={setMessage}
      />

      <PendingRemittancesSheet
        open={pendingOpen && pendingSettlements.length > 0}
        items={pendingSettlements}
        isSingleDay={isSingleDay}
        workersHref={workersHref}
        onClose={() => setPendingOpen(false)}
        onError={setMessage}
      />

      <ExpenseDetailSheet
        key={selectedExpense?.id ?? "none"}
        expense={selectedExpense}
        workerName={
          view.workers.find((worker) => worker.id === selectedExpense?.workerId)
            ?.name
        }
        onClose={() => setSelectedExpenseId(null)}
        onDeleted={() => {
          setSelectedExpenseId(null)
          setMessage(null)
        }}
        onError={setMessage}
      />
    </div>
  )
}

function MoneyRow({
  label,
  value,
  indent = false,
  valueClassName,
}: {
  label: string
  value: string
  indent?: boolean
  valueClassName?: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 first:border-t-0">
      <p className={indent ? "pl-4 text-muted-foreground" : undefined}>
        {label}
      </p>
      <p className={cn("font-medium", valueClassName)}>{value}</p>
    </div>
  )
}

function SkeletonRow() {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 first:border-t-0">
      <div className="h-4 w-28 animate-pulse bg-muted" />
      <div className="h-4 w-20 animate-pulse bg-muted" />
    </div>
  )
}

function PendingRemittancesSheet({
  open,
  items,
  isSingleDay,
  workersHref,
  onClose,
  onError,
}: {
  open: boolean
  items: ReportPendingWorker[]
  isSingleDay: boolean
  workersHref: string
  onClose: () => void
  onError: (message: string | null) => void
}) {
  const [settlingKey, setSettlingKey] = useState<string | null>(null)

  async function handleSettle(item: ReportPendingWorker) {
    const key = `${item.workerId}-${item.date}`
    setSettlingKey(key)
    const result = await settleWorker({
      workerId: item.workerId,
      date: item.date,
    })
    setSettlingKey(null)
    if (!result.ok) {
      toast.error(result.error)
      onError(result.error)
      return
    }
    onError(null)
    toast.success(`${item.workerName} settled`, {
      description:
        item.net < 0 ? `${formatRwf(Math.abs(item.net))} collected` : undefined,
    })
    if (items.length <= 1) {
      onClose()
    }
  }

  return (
    <BottomSheet
      open={open}
      title="Pending remittances"
      actionLabel="Close"
      onAction={onClose}
      onClose={onClose}
      footer={
        <Link
          href={workersHref}
          onClick={onClose}
          className="inline-flex min-h-12 w-full items-center justify-center bg-muted text-sm font-medium text-foreground"
        >
          Open Workers page
        </Link>
      }
    >
      <div className="overflow-hidden bg-muted">
        {items.map((item, index) => {
          const key = `${item.workerId}-${item.date}`
          const isSettling = settlingKey === key
          const detailParts: string[] = []
          if (!isSingleDay) {
            detailParts.push(
              `${formatKigaliShortWeekday(item.date)}, ${formatKigaliMonthDay(item.date)}`
            )
          }
          detailParts.push(`${item.cars} ${item.cars === 1 ? "car" : "cars"}`)
          if (item.remittanceOwed > 0) {
            detailParts.push(`Remit ${formatAmount(item.remittanceOwed)}`)
          }
          if (item.advances > 0) {
            detailParts.push(`Adv ${formatAmount(item.advances)}`)
          }
          const actionLabel = isSettling
            ? "Settling..."
            : item.net < 0
              ? `Collect ${formatAmount(Math.abs(item.net))}`
              : item.net > 0
                ? `Pay ${formatAmount(item.net)}`
                : "Settle"

          return (
            <div
              key={key}
              className={cn(
                "flex min-h-16 items-center justify-between gap-3 px-3 py-3",
                index > 0 ? "border-t border-border" : ""
              )}
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{item.workerName}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">
                  {detailParts.join(" · ")}
                </p>
              </div>
              <Button
                type="button"
                className="min-h-11 shrink-0 px-3 text-sm tabular-nums"
                disabled={settlingKey !== null}
                onClick={() => handleSettle(item)}
              >
                {actionLabel}
              </Button>
            </div>
          )
        })}
      </div>
    </BottomSheet>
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
      toast.error(result.error)
      onError(result.error)
      return
    }
    toast.success(`${REPORT_EXPENSE_LABELS[type]} expense logged`, {
      description: formatRwf(parsedAmount),
    })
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
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function remove() {
    if (!expense) return
    setPending(true)
    const result = await deleteExpense({ expenseId: expense.id })
    setPending(false)
    if (!result.ok) {
      toast.error(result.error)
      onError(result.error)
      return
    }
    toast.success("Expense deleted", {
      description: `${REPORT_EXPENSE_LABELS[expense.type]} · ${formatRwf(expense.amount)}`,
    })
    setConfirmDelete(false)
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
              <p className="font-medium">
                {formatKigaliTime(expense.createdAt)}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirmDelete(true)}
            className={cn(
              "min-h-12 w-full bg-secondary text-sm font-medium hover:bg-secondary/80 disabled:opacity-50",
              statusTextClass("danger")
            )}
          >
            Delete expense
          </button>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirmDelete && expense != null}
        title="Delete this expense?"
        description={
          expense
            ? `${REPORT_EXPENSE_LABELS[expense.type]} · ${formatRwf(expense.amount)}`
            : undefined
        }
        confirmLabel="Delete expense"
        pending={pending}
        pendingLabel="Deleting..."
        onCancel={() => {
          if (!pending) setConfirmDelete(false)
        }}
        onConfirm={remove}
      >
        <p className="text-sm text-muted-foreground">
          This removes the expense from the report totals.
        </p>
      </ConfirmDialog>
    </BottomSheet>
  )
}
