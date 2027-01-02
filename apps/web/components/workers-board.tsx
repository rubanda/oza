"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Phone,
  Plus,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createExpense } from "@/actions/expenses"
import { settleWorker } from "@/actions/workers"
import { BottomSheet } from "@/components/bottom-sheet"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Input } from "@/components/ui/field"
import {
  addKigaliDays,
  formatKigaliMonthDay,
  formatKigaliPeriod,
  formatKigaliWeekdayDate,
  kigaliToday,
} from "@/lib/dates"
import { formatAmount, formatRwf, parseRwfInput } from "@/lib/money"
import {
  statusBadgeClass,
  statusDotClass,
  statusTextClass,
  workerStatusTone,
} from "@/lib/status"
import {
  partitionUnsettledDays,
  unsettledRelativeLabel,
  workerDayStatus,
  workerDayStatusLabel,
  workerHasUnsettledBalance,
  type WorkerUnsettledDay,
} from "@/lib/workers"

type WorkerRow = {
  worker: { id: string; name: string; phone: string; isActive: boolean }
  cars: number
  earned: number
  remittanceOwed: number
  deferredCreditCut?: number
  advances: number
  counterPayDue: number
  net: number
  settlementPeriod?: "DAILY" | "WEEKLY" | "MONTHLY"
  periodFrom?: string
  periodTo?: string
  otherUnsettledDays?: WorkerUnsettledDay[]
}

type Filter = "all" | "unsettled" | "collect"

const ADVANCE_PRESETS = [500, 1000, 2000, 5000]

function otherUnsettledDays(row: WorkerRow) {
  return row.otherUnsettledDays ?? []
}

function otherCollectAmount(row: WorkerRow) {
  return otherUnsettledDays(row).reduce(
    (sum, day) => sum + (day.net < 0 ? Math.abs(day.net) : 0),
    0
  )
}

function isWorkerUnsettled(row: WorkerRow) {
  return workerHasUnsettledBalance(row) || otherUnsettledDays(row).length > 0
}

function collectAmount(row: WorkerRow) {
  return (row.net < 0 ? Math.abs(row.net) : 0) + otherCollectAmount(row)
}

function workerDetail(row: WorkerRow) {
  const parts = [
    `${row.cars} ${row.cars === 1 ? "car" : "cars"}`,
    `Earned ${formatRwf(row.earned)}`,
  ]
  if (row.advances > 0) {
    parts.push(`Adv ${formatAmount(row.advances)}`)
  }
  return parts.join(" · ")
}

function periodRangeLabel(day: Pick<WorkerUnsettledDay, "date" | "to">) {
  if (day.to && day.to !== day.date) {
    return formatKigaliPeriod(day.date, day.to)
  }
  return formatKigaliMonthDay(day.date)
}

function periodWord(count: number) {
  return count === 1 ? "period" : "periods"
}

function unsettledGroupSummary(
  days: WorkerUnsettledDay[],
  kind: "earlier" | "later" | "other"
) {
  if (days.length === 0) return null
  const kindLabel =
    kind === "earlier" ? "earlier" : kind === "later" ? "later" : "other"
  if (days.length === 1) {
    const day = days[0]!
    const label = `1 ${kindLabel} ${periodWord(1)} unsettled · ${periodRangeLabel(day)}`
    if (day.net < 0) return `${label} · Collect ${formatAmount(Math.abs(day.net))}`
    if (day.net > 0) return `${label} · Pay ${formatAmount(day.net)}`
    return label
  }
  const collectTotal = days.reduce(
    (sum, day) => sum + (day.net < 0 ? Math.abs(day.net) : 0),
    0
  )
  const base = `${days.length} ${kindLabel} ${periodWord(days.length)} unsettled`
  return collectTotal > 0
    ? `${base} · Collect ${formatAmount(collectTotal)}`
    : base
}

function otherUnsettledSummary(days: WorkerUnsettledDay[], selectedDate: string) {
  if (days.length === 0) return null
  const { earlier, later } = partitionUnsettledDays(days, selectedDate)
  const parts = [
    unsettledGroupSummary(earlier, "earlier"),
    unsettledGroupSummary(later, "later"),
  ].filter(Boolean)
  if (parts.length > 0) return parts.join(" · ")
  return unsettledGroupSummary(days, "other")
}

function rankTier(row: WorkerRow) {
  if (collectAmount(row) > 0) return 0
  if (isWorkerUnsettled(row)) return 1
  if (workerDayStatus(row) === "settled") return 2
  return 3
}

function settleLabel(row: WorkerRow) {
  if (row.net < 0) return `Collect ${formatRwf(Math.abs(row.net))} & Settle`
  if (row.net > 0) return `Pay ${formatRwf(row.net)} & Settle`
  if (workerHasUnsettledBalance(row)) return "Mark settled"
  const other = otherUnsettledDays(row)
  if (other.length === 1) {
    const day = other[0]!
    const dayLabel = formatKigaliMonthDay(day.date)
    if (day.net < 0) {
      return `Settle ${dayLabel} · Collect ${formatRwf(Math.abs(day.net))}`
    }
    if (day.net > 0) {
      return `Settle ${dayLabel} · Pay ${formatRwf(day.net)}`
    }
    return `Settle ${dayLabel}`
  }
  return workerDayStatusLabel(row) ?? "Settled"
}

export function WorkersBoard({
  rows,
  date,
}: {
  rows: WorkerRow[]
  date?: string
}) {
  const router = useRouter()
  const today = kigaliToday()
  const selectedDate = date ?? today
  const [filter, setFilter] = useState<Filter>("all")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const ranked = useMemo(() => {
    return [...rows].sort((a, b) => {
      const aTier = rankTier(a)
      const bTier = rankTier(b)
      if (aTier !== bTier) return aTier - bTier
      return a.worker.name.localeCompare(b.worker.name)
    })
  }, [rows])

  const unsettledCount = ranked.filter(isWorkerUnsettled).length
  const collectCount = ranked.filter((row) => collectAmount(row) > 0).length
  const toCollect = ranked.reduce((sum, row) => sum + collectAmount(row), 0)
  const cars = ranked.reduce((sum, row) => sum + row.cars, 0)
  const earned = ranked.reduce((sum, row) => sum + row.earned, 0)

  const visible = ranked.filter((row) => {
    if (filter === "unsettled") return isWorkerUnsettled(row)
    if (filter === "collect") return collectAmount(row) > 0
    return true
  })

  const selected = ranked.find((row) => row.worker.id === selectedId) ?? null

  function goToDate(nextDate: string) {
    if (!nextDate || nextDate > today) return
    router.push(
      nextDate === today
        ? "/dashboard/workers"
        : `/dashboard/workers?date=${nextDate}`
    )
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-[1.75rem] leading-9 font-medium tracking-tight sm:text-[2rem] sm:leading-10">
          Workers
        </h1>
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
          {unsettledCount > 0
            ? `${unsettledCount} not settled · ${formatRwf(toCollect)} to collect · ${cars} ${cars === 1 ? "car" : "cars"} · ${formatRwf(earned)} earned`
            : `All settled · ${cars} ${cars === 1 ? "car" : "cars"} · ${formatRwf(earned)} earned`}
        </p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-label="Previous day"
          className="inline-flex size-11 items-center justify-center text-muted-foreground"
          onClick={() => goToDate(addKigaliDays(selectedDate, -1))}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <p className="text-sm font-medium">
          {formatKigaliWeekdayDate(selectedDate)}
        </p>
        <button
          type="button"
          aria-label="Next day"
          disabled={selectedDate >= today}
          className="inline-flex size-11 items-center justify-center text-muted-foreground disabled:opacity-30"
          onClick={() => goToDate(addKigaliDays(selectedDate, 1))}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 bg-muted p-1">
        {(
          [
            ["all", `All (${ranked.length})`],
            ["unsettled", `Not settled (${unsettledCount})`],
            ["collect", `To collect (${collectCount})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cn(
              "min-h-11 px-1.5 text-xs font-medium sm:px-3 sm:text-sm",
              filter === value
                ? "bg-card text-foreground dark:bg-background"
                : "text-muted-foreground"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {message ? (
        <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
          {message}
        </p>
      ) : null}

      {ranked.length === 0 ? (
        <p className="text-sm text-muted-foreground">No workers yet.</p>
      ) : null}

      {visible.length === 0 && ranked.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          {filter === "unsettled"
            ? "All workers are settled."
            : "Nothing to collect right now."}
        </p>
      ) : null}

      {visible.length > 0 ? (
        <div className="overflow-hidden bg-card dark:bg-secondary">
          {visible.map((row, index) => {
            const status = workerDayStatus(row)
            const otherDays = otherUnsettledDays(row)
            const unsettled = isWorkerUnsettled(row)
            const statusTone = workerStatusTone(status, otherDays.length > 0)
            const otherCollect = otherCollectAmount(row)
            const otherSummary = otherUnsettledSummary(otherDays, selectedDate)

            return (
              <button
                key={row.worker.id}
                type="button"
                onClick={() => {
                  setMessage(null)
                  setSelectedId(row.worker.id)
                }}
                className={cn(
                  "flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left",
                  index > 0 ? "border-t border-border" : ""
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-medium">{row.worker.name}</span>
                    {unsettled ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium",
                          statusBadgeClass("warning")
                        )}
                      >
                        <span
                          className={cn("size-1.5", statusDotClass("warning"))}
                          aria-hidden="true"
                        />
                        Not settled
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-muted-foreground tabular-nums">
                    {workerDetail(row)}
                  </span>
                  {otherSummary ? (
                    <span
                      className={cn(
                        "mt-0.5 block truncate text-xs font-medium tabular-nums",
                        statusTextClass("warning")
                      )}
                    >
                      {otherSummary}
                    </span>
                  ) : null}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {status === "collect" ? (
                    <span className="bg-primary px-2.5 py-1 text-sm font-medium text-primary-foreground tabular-nums">
                      Collect {formatAmount(Math.abs(row.net))}
                    </span>
                  ) : status === "pay" ? (
                    <span className="bg-primary px-2.5 py-1 text-sm font-medium text-primary-foreground tabular-nums">
                      Pay {formatAmount(row.net)}
                    </span>
                  ) : status === "unsettled" ? (
                    <span className="bg-primary px-2.5 py-1 text-sm font-medium text-primary-foreground">
                      Settle
                    </span>
                  ) : otherDays.length > 0 ? (
                    <span
                      className={cn(
                        "px-2.5 py-1 text-sm font-medium tabular-nums",
                        statusBadgeClass("warning")
                      )}
                    >
                      {otherCollect > 0
                        ? `Collect ${formatAmount(otherCollect)}`
                        : "Not settled"}
                    </span>
                  ) : statusTone === "positive" ? (
                    <span
                      className={cn(
                        "inline-flex items-center px-2 py-0.5 text-xs font-medium",
                        statusBadgeClass("positive")
                      )}
                    >
                      {workerDayStatusLabel(row)}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      {workerDayStatusLabel(row)}
                    </span>
                  )}
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
              </button>
            )
          })}
        </div>
      ) : null}

      <WorkerDetailSheet
        key={selected ? `${selected.worker.id}-${selectedDate}` : "none"}
        row={selected}
        date={selectedDate}
        isToday={selectedDate === today}
        onClose={() => setSelectedId(null)}
        onMessage={setMessage}
      />
    </div>
  )
}

function WorkerDetailSheet({
  row,
  date,
  isToday,
  onClose,
  onMessage,
}: {
  row: WorkerRow | null
  date: string
  isToday: boolean
  onClose: () => void
  onMessage: (message: string | null) => void
}) {
  const router = useRouter()
  const [advanceOpen, setAdvanceOpen] = useState(false)
  const [amount, setAmount] = useState("")
  const [pending, setPending] = useState(false)
  const [settlingDate, setSettlingDate] = useState<string | null>(null)
  const [confirmSettle, setConfirmSettle] = useState<{
    from: string
    to: string
    closeOnSuccess: boolean
    remittanceOwed: number
    advances: number
    counterPayDue: number
    deferredCreditCut: number
    net: number
  } | null>(null)
  const parsedAmount = parseRwfInput(amount)

  const otherDays = row ? otherUnsettledDays(row) : []
  const { earlier: earlierDaysList, later: laterDaysList } =
    partitionUnsettledDays(otherDays, date)
  const hasSelectedDayUnsettled = row ? workerHasUnsettledBalance(row) : false
  const canFooterSettle =
    Boolean(row) && (hasSelectedDayUnsettled || otherDays.length === 1)
  const unsettled = row ? isWorkerUnsettled(row) : false
  const periodFrom = row?.periodFrom ?? date
  const periodTo = row?.periodTo ?? date
  const periodLabel =
    periodFrom === periodTo
      ? formatKigaliMonthDay(periodFrom)
      : formatKigaliPeriod(periodFrom, periodTo)
  const otherSectionTitle =
    earlierDaysList.length > 0 && laterDaysList.length === 0
      ? "Unsettled earlier periods"
      : laterDaysList.length > 0 && earlierDaysList.length === 0
        ? "Unsettled later periods"
        : "Other unsettled periods"

  function resetAdvance() {
    setAdvanceOpen(false)
    setAmount("")
  }

  async function addAdvance() {
    if (!row || parsedAmount <= 0 || pending) return
    setPending(true)
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `advance-${row.worker.id}-${parsedAmount}-${Date.now()}`
    const result = await createExpense({
      type: "ADVANCE",
      amount: parsedAmount,
      workerId: row.worker.id,
      occurredOn: date,
      idempotencyKey,
    })
    if (!result.ok) {
      setPending(false)
      onMessage(result.error)
      toast.error(result.error)
      return
    }
    onMessage(null)
    toast.success(`${formatRwf(parsedAmount)} advance recorded`, {
      description: row.worker.name,
    })
    resetAdvance()
    router.refresh()
    setPending(false)
  }

  function requestSettle(input: {
    from: string
    to: string
    closeOnSuccess: boolean
    remittanceOwed: number
    advances: number
    counterPayDue: number
    deferredCreditCut?: number
    net: number
  }) {
    setConfirmSettle({
      from: input.from,
      to: input.to,
      closeOnSuccess: input.closeOnSuccess,
      remittanceOwed: input.remittanceOwed,
      advances: input.advances,
      counterPayDue: input.counterPayDue,
      deferredCreditCut: input.deferredCreditCut ?? 0,
      net: input.net,
    })
  }

  async function settleForRange(
    from: string,
    to: string,
    closeOnSuccess: boolean
  ) {
    if (!row || pending) return
    setPending(true)
    setSettlingDate(from)
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `settle-${row.worker.id}-${from}-${to}-${Date.now()}`
    const result = await settleWorker({
      workerId: row.worker.id,
      date: from,
      from,
      to,
      confirmed: true,
      idempotencyKey,
    })
    setSettlingDate(null)
    setConfirmSettle(null)
    if (!result.ok) {
      setPending(false)
      onMessage(result.error)
      toast.error(result.error)
      return
    }
    onMessage(null)
    toast.success(
      from === periodFrom && to === periodTo
        ? `${row.worker.name} settled`
        : `${row.worker.name} settled for ${formatKigaliPeriod(from, to)}`
    )
    router.refresh()
    setPending(false)
    if (closeOnSuccess) onClose()
  }

  async function handleFooterSettle() {
    if (!row) return
    if (hasSelectedDayUnsettled) {
      requestSettle({
        from: periodFrom,
        to: periodTo,
        closeOnSuccess: otherDays.length === 0,
        remittanceOwed: row.remittanceOwed,
        advances: row.advances,
        counterPayDue: row.counterPayDue,
        deferredCreditCut: row.deferredCreditCut,
        net: row.net,
      })
      return
    }
    if (otherDays.length === 1) {
      const day = otherDays[0]!
      requestSettle({
        from: day.date,
        to: day.to ?? day.date,
        closeOnSuccess: true,
        remittanceOwed: day.remittanceOwed,
        advances: day.advances,
        counterPayDue: day.counterPayDue,
        deferredCreditCut: day.deferredCreditCut,
        net: day.net,
      })
    }
  }

  return (
    <>
    <BottomSheet
      open={row != null}
      title={row?.worker.name ?? "Worker"}
      hideHeader
      onClose={() => {
        resetAdvance()
        setConfirmSettle(null)
        onClose()
      }}
      footer={
        row ? (
          <Button
            type="button"
            className="min-h-12 w-full text-base"
            disabled={pending || !canFooterSettle}
            onClick={handleFooterSettle}
          >
            {settlingDate ? "Settling..." : settleLabel(row)}
          </Button>
        ) : null
      }
    >
      {row ? (
        <div className="grid gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-2xl font-semibold tracking-tight">
                {row.worker.name}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {row.worker.phone || "No phone"} · {row.cars}{" "}
                {row.cars === 1 ? "car" : "cars"} · {periodLabel}
                {isToday && periodFrom === periodTo ? " (today)" : ""}
              </p>
              <div className="mt-2">
                {unsettled ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium",
                      statusBadgeClass("warning")
                    )}
                  >
                    <span
                      className={cn("size-1.5", statusDotClass("warning"))}
                      aria-hidden="true"
                    />
                    Not settled
                  </span>
                ) : workerDayStatus(row) === "settled" ? (
                  <span
                    className={cn(
                      "inline-flex items-center px-2 py-0.5 text-xs font-medium",
                      statusBadgeClass("positive")
                    )}
                  >
                    {workerDayStatusLabel(row)}
                  </span>
                ) : (
                  <span className="text-xs font-medium text-muted-foreground">
                    {workerDayStatusLabel(row)}
                  </span>
                )}
              </div>
            </div>
            {row.worker.phone ? (
              <a
                href={`tel:${row.worker.phone}`}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 bg-secondary px-3 text-sm font-medium"
              >
                <Phone className="size-4" aria-hidden="true" />
                Call
              </a>
            ) : null}
          </div>

          <div className="overflow-hidden bg-muted">
            <div className="flex items-center justify-between gap-3 px-3 py-3">
              <p className="text-sm text-muted-foreground">
                {isToday ? "Earned today" : "Earned"}
              </p>
              <p className="font-medium tabular-nums">
                {formatRwf(row.earned)}
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
              <p className="text-sm text-muted-foreground">
                Owner cut to remit
              </p>
              <p
                className={cn(
                  "font-medium tabular-nums",
                  row.remittanceOwed > 0 && statusTextClass("warning")
                )}
              >
                {formatRwf(row.remittanceOwed)}
              </p>
            </div>
            {row.counterPayDue > 0 ? (
              <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
                <p className="text-sm text-muted-foreground">Pay at counter</p>
                <p className="font-medium tabular-nums">
                  {formatRwf(row.counterPayDue)}
                </p>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
              <p className="text-sm text-muted-foreground">Advances</p>
              <p className="font-medium tabular-nums">
                {formatRwf(row.advances)}
              </p>
            </div>
            {(row.deferredCreditCut ?? 0) > 0 ? (
              <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
                <p className="text-sm text-muted-foreground">
                  Credit excluded
                </p>
                <p className="font-medium tabular-nums text-muted-foreground">
                  {formatRwf(row.deferredCreditCut ?? 0)}
                </p>
              </div>
            ) : null}
          </div>

          {otherDays.length > 0 ? (
            <div className="grid gap-2">
              <p
                className={cn(
                  "text-xs font-medium tracking-wide uppercase",
                  statusTextClass("warning")
                )}
              >
                {otherSectionTitle}
              </p>
              <div className="overflow-hidden bg-muted">
                {otherDays.map((day, index) => {
                  const isSettlingDay = settlingDate === day.date
                  const relative = unsettledRelativeLabel(day, date)
                  const dayActionLabel = isSettlingDay
                    ? "Settling..."
                    : day.net < 0
                      ? `Collect ${formatAmount(Math.abs(day.net))}`
                      : day.net > 0
                        ? `Pay ${formatAmount(day.net)}`
                        : "Settle"

                  return (
                    <div
                      key={`${day.date}-${day.to ?? day.date}`}
                      className={cn(
                        "flex min-h-14 items-center justify-between gap-3 px-3 py-2.5",
                        index > 0 ? "border-t border-border" : ""
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {periodRangeLabel(day)}
                          {relative !== "other" ? (
                            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                              ({relative})
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {day.cars} {day.cars === 1 ? "car" : "cars"}
                          {day.remittanceOwed > 0
                            ? ` · Remit ${formatAmount(day.remittanceOwed)}`
                            : ""}
                          {day.advances > 0
                            ? ` · Adv ${formatAmount(day.advances)}`
                            : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        className="min-h-11 shrink-0 px-3 text-sm tabular-nums"
                        disabled={pending}
                        onClick={() =>
                          requestSettle({
                            from: day.date,
                            to: day.to ?? day.date,
                            closeOnSuccess:
                              !hasSelectedDayUnsettled &&
                              otherDays.length === 1,
                            remittanceOwed: day.remittanceOwed,
                            advances: day.advances,
                            counterPayDue: day.counterPayDue,
                            deferredCreditCut: day.deferredCreditCut,
                            net: day.net,
                          })
                        }
                      >
                        {dayActionLabel}
                      </Button>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}

          <div className="overflow-hidden bg-muted">
            <button
              type="button"
              onClick={() => setAdvanceOpen((open) => !open)}
              className="flex min-h-12 w-full items-center justify-between gap-3 px-3 text-left text-sm font-medium"
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="size-4" aria-hidden="true" />
                Record cash advance
              </span>
              {advanceOpen ? (
                <ChevronDown className="size-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-4 text-muted-foreground" />
              )}
            </button>
            {advanceOpen ? (
              <div className="grid gap-3 border-t border-border p-3">
                <Input
                  inputMode="numeric"
                  placeholder="Amount (RWF)"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  aria-label="Advance amount"
                />
                <div className="grid grid-cols-4 gap-2">
                  {ADVANCE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(String(parsedAmount + preset))}
                      className="min-h-11 bg-card text-sm font-medium dark:bg-background"
                    >
                      +{formatAmount(preset)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="min-h-12 text-sm font-medium"
                    onClick={resetAdvance}
                  >
                    Cancel
                  </button>
                  <Button
                    type="button"
                    className="min-h-12"
                    disabled={pending || parsedAmount <= 0}
                    onClick={addAdvance}
                  >
                    Add
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </BottomSheet>
    <ConfirmDialog
      open={confirmSettle != null && row != null}
      title="Confirm settlement"
      description={
        confirmSettle
          ? formatKigaliPeriod(confirmSettle.from, confirmSettle.to)
          : undefined
      }
      confirmLabel={
        confirmSettle
          ? confirmSettle.net < 0
            ? `Collect ${formatRwf(Math.abs(confirmSettle.net))} & settle`
            : confirmSettle.net > 0
              ? `Pay ${formatRwf(confirmSettle.net)} & settle`
              : "Confirm settle"
          : "Confirm settle"
      }
      pending={pending}
      pendingLabel="Settling..."
      onCancel={() => {
        if (!pending) setConfirmSettle(null)
      }}
      onConfirm={() => {
        if (!confirmSettle) return
        void settleForRange(
          confirmSettle.from,
          confirmSettle.to,
          confirmSettle.closeOnSuccess
        )
      }}
    >
      {confirmSettle ? (
        <div className="grid gap-2 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Owner cut to remit</span>
            <span className="tabular-nums">
              {formatRwf(confirmSettle.remittanceOwed)}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Advances to recover</span>
            <span className="tabular-nums">
              {formatRwf(confirmSettle.advances)}
            </span>
          </div>
          {confirmSettle.counterPayDue > 0 ? (
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Pay worker share</span>
              <span className="tabular-nums">
                {formatRwf(confirmSettle.counterPayDue)}
              </span>
            </div>
          ) : null}
          {confirmSettle.deferredCreditCut > 0 ? (
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                Credit washes excluded
              </span>
              <span className="tabular-nums text-muted-foreground">
                {formatRwf(confirmSettle.deferredCreditCut)}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between gap-3 border-t border-border pt-2 font-medium">
            <span>
              {confirmSettle.net < 0
                ? "Collect from worker"
                : confirmSettle.net > 0
                  ? "Pay worker"
                  : "Net"}
            </span>
            <span className="tabular-nums">
              {formatRwf(Math.abs(confirmSettle.net))}
            </span>
          </div>
        </div>
      ) : null}
    </ConfirmDialog>
    </>
  )
}
