"use client"

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Plus,
  ReceiptText,
  Share,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createExpense, deleteExpense } from "@/actions/expenses"
import { updateReceiptPreferences } from "@/actions/settings"
import { settleWorker } from "@/actions/workers"
import { BottomSheet } from "@/components/bottom-sheet"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { OzaLogo } from "@/components/oza-logo"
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
import {
  buildWhatsAppShareUrl,
  formatReportSummary,
  type ReportDailyPoint,
  type ReportHourlyPoint,
  type ReportPendingWorker,
  type ReportServiceSummary,
} from "@/lib/report"
import {
  buildReceiptModel,
  createReceiptPdfBlob,
  createReceiptPngBlob,
  downloadBlob,
  shareOrDownloadFile,
  type ReceiptModel,
} from "@/lib/report-receipt"
import { statusDotClass, statusTextClass } from "@/lib/status"

type ExpenseType = keyof typeof EXPENSE_LABELS

type ReportExpense = {
  id: string
  type: ExpenseType
  customName?: string
  amount: number
  note: string
  workerId: string | null
  occurredOn: string
  createdAt: string
}

type ReportData = {
  carWashName: string
  showReceiptGrossAndPayouts?: boolean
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
    deferredCredit?: number
    expenses: number
    advances?: number
    advancesOutstanding?: number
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
  outstandingCredit?: {
    id: string
    plate: string
    chargedAmount: number
    customerName: string
    customerPhone: string
    notes: string
  }[]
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
  { value: "SALARY", label: "Salary" },
  { value: "ADVANCE", label: "Advance" },
  { value: "OTHER", label: "Other" },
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

function expenseTitle(expense: Pick<ReportExpense, "type" | "customName">) {
  if (expense.type === "OTHER" && expense.customName?.trim()) {
    return expense.customName.trim()
  }
  return REPORT_EXPENSE_LABELS[expense.type]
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
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [pendingOpen, setPendingOpen] = useState(false)
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(
    null
  )
  const [moneyFlowOpen, setMoneyFlowOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [shareLabel, setShareLabel] = useState("Share")
  const [draftFrom, setDraftFrom] = useState(data.from)
  const [draftTo, setDraftTo] = useState(data.to)
  const [showReceiptGrossAndPayouts, setShowReceiptGrossAndPayouts] = useState(
    data.showReceiptGrossAndPayouts ?? true
  )
  const [savingReceiptPreference, setSavingReceiptPreference] = useState(false)

  useEffect(() => {
    if (data.showReceiptGrossAndPayouts !== undefined) {
      setShowReceiptGrossAndPayouts(data.showReceiptGrossAndPayouts)
    }
  }, [data.showReceiptGrossAndPayouts])

  useEffect(() => {
    const today = kigaliToday()
    router.prefetch("/dashboard/report", { kind: "full" })
    router.prefetch("/dashboard/report?range=1w", { kind: "full" })
    router.prefetch("/dashboard/report?range=1m", { kind: "full" })
    router.prefetch("/dashboard/report?range=3m", { kind: "full" })
    const custom = customRangeBounds("today", today, today, today)
    router.prefetch(
      `/dashboard/report?range=custom&from=${custom.from}&to=${custom.to}`,
      { kind: "full" }
    )
  }, [router])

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
    setReceiptOpen(false)
    setPendingOpen(false)
    setSelectedExpenseId(null)
    setMessage(null)
  }, [view.range, view.from, view.to])

  const summary = useMemo(
    () =>
      formatReportSummary({
        carWashName: view.carWashName,
        periodLabel,
        isOwner: view.isOwner,
        totals: view.totals,
      }),
    [periodLabel, view.carWashName, view.isOwner, view.totals]
  )

  const whatsappHref = useMemo(() => buildWhatsAppShareUrl(summary), [summary])

  const receiptModel = useMemo(
    () =>
      buildReceiptModel({
        carWashName: view.carWashName,
        periodLabel,
        from: view.from,
        to: view.to,
        isOwner: view.isOwner,
        isSingleDay,
        showGrossAndPayouts: showReceiptGrossAndPayouts,
        totals: view.totals,
      }),
    [
      isSingleDay,
      periodLabel,
      showReceiptGrossAndPayouts,
      view.carWashName,
      view.from,
      view.isOwner,
      view.to,
      view.totals,
    ]
  )

  async function toggleReceiptGrossAndPayouts() {
    if (!view.isOwner || savingReceiptPreference) return
    const previous = showReceiptGrossAndPayouts
    const next = !previous
    setShowReceiptGrossAndPayouts(next)
    setSavingReceiptPreference(true)
    const result = await updateReceiptPreferences({
      showReceiptGrossAndPayouts: next,
    })
    setSavingReceiptPreference(false)
    if (!result.ok) {
      setShowReceiptGrossAndPayouts(previous)
      toast.error(result.error)
      return
    }
    toast.success(
      next
        ? "Gross & worker payouts shown on receipts"
        : "Gross & worker payouts hidden on receipts"
    )
  }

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

  async function copySummaryText() {
    try {
      await navigator.clipboard.writeText(summary)
      toast.success("Report copied to clipboard")
    } catch {
      toast.error("Could not copy report.")
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 pb-6 md:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="min-w-0 truncate text-[1.75rem] leading-9 font-medium tracking-tight sm:text-[2rem] sm:leading-10">
          {requestedRange === "today" ? "Daily report" : "Report"}
        </h1>
        <div className="flex items-center gap-1.5 sm:shrink-0">
          {isSingleDay ? (
            <button
              type="button"
              onClick={() => setLogOpen(true)}
              disabled={loading}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50 sm:flex-initial"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Expense</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setReceiptOpen(true)}
            disabled={loading}
            className={cn(
              "inline-flex min-h-12 flex-1 items-center justify-center gap-2 px-3 text-sm font-medium disabled:opacity-50 sm:flex-initial",
              isSingleDay
                ? "bg-card dark:bg-secondary"
                : "bg-primary text-primary-foreground"
            )}
          >
            <ReceiptText className="size-4" aria-hidden="true" />
            <span>Receipt</span>
          </button>
          {loading ? (
            <button
              type="button"
              disabled
              aria-label={`Share ${periodLabel} report on WhatsApp`}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 bg-card px-3 text-sm font-medium opacity-50 dark:bg-secondary sm:flex-initial"
            >
              <WhatsAppIcon />
              <span>WhatsApp</span>
            </button>
          ) : (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Share ${periodLabel} report on WhatsApp`}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 bg-card px-3 text-sm font-medium dark:bg-secondary sm:flex-initial"
            >
              <WhatsAppIcon />
              <span>WhatsApp</span>
            </a>
          )}
        </div>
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
                  Owner's cut collected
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
                  Operating expense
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
                  {(view.totals.advances ?? 0) > 0
                    ? ` · Advances ${formatRwf(view.totals.advances ?? 0)}${(view.totals.advancesOutstanding ?? 0) > 0
                      ? ` (${formatRwf(view.totals.advancesOutstanding ?? 0)} outstanding)`
                      : " recovered via settlement"
                    }`
                    : ""}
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
                  Operating expense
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
                    ? ` from ${view.pendingWorkers} ${view.pendingWorkers === 1 ? "worker" : "workers"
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
                    ? ` from ${view.pendingWorkers} ${view.pendingWorkers === 1 ? "worker" : "workers"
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
                        {expenseTitle(expense)}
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
                  <div className="px-4 py-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      {isSingleDay
                        ? view.from === today
                          ? "No expenses logged today."
                          : "No expenses logged on this date."
                        : "No expenses in this period."}
                    </p>
                    {isSingleDay && !loading ? (
                      <button
                        type="button"
                        onClick={() => setLogOpen(true)}
                        className="mt-3 inline-flex min-h-10 items-center justify-center bg-muted px-3 text-sm font-medium text-foreground"
                      >
                        Log an expense
                      </button>
                    ) : null}
                  </div>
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
                          width: `${maxCharged > 0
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
                            width: `${maxServiceCharged > 0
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
                          label="Remitted from washers"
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
                  {(view.totals.deferredCredit ?? 0) > 0 ? (
                    <MoneyRow
                      label="Outstanding credit (not collected)"
                      value={formatRwf(view.totals.deferredCredit ?? 0)}
                      valueClassName={statusTextClass("warning")}
                    />
                  ) : null}
                  {(view.totals.advancesOutstanding ?? 0) > 0 ? (
                    <MoneyRow
                      label="Advances outstanding"
                      value={formatRwf(view.totals.advancesOutstanding ?? 0)}
                      valueClassName={statusTextClass("warning")}
                    />
                  ) : null}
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

        {(view.outstandingCredit?.length ?? 0) > 0 ? (
          <section className="grid gap-2">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Outstanding credit
            </p>
            <div className="overflow-hidden bg-card dark:bg-secondary">
              {view.outstandingCredit!.map((item, index) => (
                <div
                  key={item.id}
                  className={cn(
                    "flex items-start justify-between gap-3 px-4 py-3",
                    index > 0 ? "border-t border-border" : ""
                  )}
                >
                  <div className="min-w-0">
                    <p className="font-medium tracking-wide">{item.plate}</p>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {[item.customerName, item.customerPhone, item.notes]
                        .filter(Boolean)
                        .join(" · ") || "No customer details"}
                    </p>
                  </div>
                  <p className="shrink-0 font-medium tabular-nums">
                    {formatRwf(item.chargedAmount)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <ReceiptSheet
        open={receiptOpen}
        model={receiptModel}
        isOwner={view.isOwner}
        showGrossAndPayouts={showReceiptGrossAndPayouts}
        savingPreference={savingReceiptPreference}
        onToggleGrossAndPayouts={toggleReceiptGrossAndPayouts}
        onClose={() => setReceiptOpen(false)}
        onCopyText={copySummaryText}
      />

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

const subscribeNoop = () => () => { }

function getCanShareFilesSnapshot() {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false
  }
  try {
    return navigator.canShare({
      files: [new File([""], "receipt.png", { type: "image/png" })],
    })
  } catch {
    return false
  }
}

function ReceiptSheet({
  open,
  model,
  isOwner,
  showGrossAndPayouts,
  savingPreference,
  onToggleGrossAndPayouts,
  onClose,
  onCopyText,
}: {
  open: boolean
  model: ReceiptModel
  isOwner: boolean
  showGrossAndPayouts: boolean
  savingPreference: boolean
  onToggleGrossAndPayouts: () => void
  onClose: () => void
  onCopyText: () => void
}) {
  const canShareFiles = useSyncExternalStore(
    subscribeNoop,
    getCanShareFilesSnapshot,
    () => false
  )
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null)

  async function handleExport(
    format: "png" | "pdf",
    mode: "auto" | "download" = "auto"
  ) {
    if (exporting) return
    setExporting(format)
    try {
      const blob =
        format === "png"
          ? await createReceiptPngBlob(model)
          : await createReceiptPdfBlob(model)
      const filename = `${model.filenameBase}.${format}`
      if (mode === "download") {
        downloadBlob(blob, filename)
        toast.success(`Receipt ${format.toUpperCase()} downloaded`)
        return
      }
      const outcome = await shareOrDownloadFile(
        blob,
        filename,
        `${model.carWashName} — ${model.periodLabel}`
      )
      if (outcome === "downloaded") {
        toast.success(`Receipt ${format.toUpperCase()} downloaded`)
      }
    } catch {
      toast.error(`Could not export ${format.toUpperCase()}.`)
    } finally {
      setExporting(null)
    }
  }

  const ActionIcon = canShareFiles ? Share : Download

  return (
    <BottomSheet
      open={open}
      title="Receipt"
      subtitle={model.periodLabel}
      actionLabel="Close"
      onAction={onClose}
      onClose={onClose}
      footer={
        <div className="grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              className="min-h-12 w-full gap-2 text-sm"
              disabled={exporting !== null}
              onClick={() => handleExport("png")}
            >
              <ActionIcon className="size-4" aria-hidden="true" />
              {exporting === "png"
                ? "Preparing..."
                : canShareFiles
                  ? "Share PNG"
                  : "Download PNG"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="min-h-12 w-full gap-2 text-sm"
              disabled={exporting !== null}
              onClick={() => handleExport("pdf")}
            >
              <ActionIcon className="size-4" aria-hidden="true" />
              {exporting === "pdf"
                ? "Preparing..."
                : canShareFiles
                  ? "Share PDF"
                  : "Download PDF"}
            </Button>
          </div>
          <div className="flex items-center justify-between gap-2 pt-0.5 text-xs text-muted-foreground">
            {canShareFiles ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExport("png", "download")}
                  className="font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  Save PNG
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExport("pdf", "download")}
                  className="font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  Save PDF
                </button>
              </div>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={onCopyText}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground"
            >
              <Copy className="size-3.5" aria-hidden="true" />
              Copy text
            </button>
          </div>
        </div>
      }
    >
      <div className="grid gap-3">
        {isOwner ? (
          <div className="overflow-hidden bg-card dark:bg-secondary">
            <button
              type="button"
              role="switch"
              aria-checked={showGrossAndPayouts}
              disabled={savingPreference}
              onClick={onToggleGrossAndPayouts}
              className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-left disabled:opacity-60"
            >
              <span>
                <span className="block text-sm font-medium">
                  Gross & worker payouts
                </span>
                <span className="block text-xs text-muted-foreground">
                  {showGrossAndPayouts
                    ? "Shown on receipts for this car wash"
                    : "Hidden — showing total income, expenses, and net"}
                </span>
              </span>
              <span
                className={cn(
                  "relative h-8 w-14 shrink-0",
                  showGrossAndPayouts ? "bg-primary" : "bg-border"
                )}
                aria-hidden="true"
              >
                <span
                  className={cn(
                    "absolute top-1 left-1 size-6 transition-transform duration-150",
                    showGrossAndPayouts
                      ? "translate-x-6 bg-primary-foreground"
                      : "translate-x-0 bg-foreground"
                  )}
                />
              </span>
            </button>
          </div>
        ) : null}
        <div className="bg-[#f4f5f6] p-4 dark:bg-muted">
        <div className="mx-auto w-full max-w-sm border border-black/15 bg-white p-5 font-mono text-xs text-black">
          <div className="border-b border-dashed border-black/20 pb-4 text-center">
            <div className="flex justify-center">
              <OzaLogo tone="light" className="h-5 self-center" />
            </div>
            <p className="mt-2.5 font-sans text-sm font-semibold tracking-tight break-words">
              {model.carWashName}
            </p>
            <p className="mt-1 text-[10px] tracking-widest text-neutral-500 uppercase">
              {model.subtitle}
            </p>
            <p className="mt-0.5 text-[10px] text-neutral-500">
              {model.periodLabel}
            </p>
          </div>

          <div className="space-y-2 border-b border-dashed border-black/20 py-3.5">
            {model.revenueRows.map((row) => (
              <div
                key={row.label}
                className={cn(
                  "flex items-center justify-between gap-3 tabular-nums",
                  row.emphasis === "strong"
                    ? "font-semibold text-black"
                    : row.emphasis === "muted"
                      ? "text-neutral-600"
                      : "text-neutral-900"
                )}
              >
                <span className="min-w-0 truncate">{row.label}</span>
                <span className="shrink-0">{row.value}</span>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-b border-dashed border-black/20 py-3.5">
            {model.summaryRows.map((row) => (
              <div
                key={row.label}
                className={cn(
                  "flex items-center justify-between gap-3 tabular-nums",
                  row.emphasis === "strong"
                    ? "font-semibold text-black"
                    : row.emphasis === "muted"
                      ? "text-neutral-600"
                      : "text-neutral-900"
                )}
              >
                <span className="min-w-0 truncate">{row.label}</span>
                <span className="shrink-0">{row.value}</span>
              </div>
            ))}
          </div>

          {model.netProfit ? (
            <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-black/20 py-4 tabular-nums">
              <span className="shrink-0 text-xs font-bold tracking-wider uppercase">
                {model.netProfit.label}
              </span>
              <span className="shrink-0 text-lg font-bold">
                {model.netProfit.value}
              </span>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 pt-3 text-[10px] text-neutral-500">
            <span>Oza · Kigali</span>
            <span>All amounts in RWF</span>
          </div>
        </div>
        </div>
      </div>
    </BottomSheet>
  )
}

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.78 14.01c-.24.68-1.42 1.3-1.96 1.38-.5.08-1.13.11-1.83-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-2.99 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.58.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.28 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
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
  const [customName, setCustomName] = useState("")
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [workerId, setWorkerId] = useState("")
  const [pending, setPending] = useState(false)
  const parsedAmount = parseRwfInput(amount)
  const trimmedCustomName = customName.trim()
  const canSave =
    parsedAmount > 0 && (type !== "OTHER" || trimmedCustomName.length > 0)

  useEffect(() => {
    if (!open) return
    setType("SOAP")
    setCustomName("")
    setAmount("")
    setNote("")
    setWorkerId("")
  }, [open])

  async function save() {
    if (!canSave) return
    setPending(true)
    const result = await createExpense({
      type,
      customName: type === "OTHER" ? trimmedCustomName : undefined,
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
    const label =
      type === "OTHER" ? trimmedCustomName : REPORT_EXPENSE_LABELS[type]
    toast.success(`${label} expense logged`, {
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
          disabled={pending || !canSave}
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
        {type === "OTHER" ? (
          <div className="grid gap-2">
            <Label htmlFor="expense-custom-name">Expense name</Label>
            <Input
              id="expense-custom-name"
              value={customName}
              maxLength={80}
              placeholder="e.g. Fuel, Rent, Towels"
              onChange={(event) => setCustomName(event.target.value)}
            />
          </div>
        ) : null}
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
      description: `${expenseTitle(expense)} · ${formatRwf(expense.amount)}`,
    })
    setConfirmDelete(false)
    onDeleted()
  }

  return (
    <BottomSheet
      open={expense != null}
      title={expense ? expenseTitle(expense) : "Expense"}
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
            ? `${expenseTitle(expense)} · ${formatRwf(expense.amount)}`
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
