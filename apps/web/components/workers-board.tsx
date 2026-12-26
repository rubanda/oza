"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, ChevronRight, Phone, Plus } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createExpense } from "@/actions/expenses"
import { settleWorker } from "@/actions/workers"
import { BottomSheet } from "@/components/bottom-sheet"
import { Input } from "@/components/ui/field"
import { formatAmount, formatRwf, parseRwfInput } from "@/lib/money"
import { workerDayStatus, workerDayStatusLabel } from "@/lib/workers"

type WorkerRow = {
  worker: { id: string; name: string; phone: string; isActive: boolean }
  cars: number
  earned: number
  remittanceOwed: number
  advances: number
  counterPayDue: number
  net: number
}

type Filter = "all" | "collect"

const ADVANCE_PRESETS = [500, 1000, 2000, 5000]

function needsAction(row: WorkerRow) {
  return row.net !== 0
}

function collectAmount(row: WorkerRow) {
  return row.net < 0 ? Math.abs(row.net) : 0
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

function settleLabel(row: WorkerRow) {
  if (row.net < 0) return `Collect ${formatRwf(Math.abs(row.net))} & Settle`
  if (row.net > 0) return `Pay ${formatRwf(row.net)} & Settle`
  return workerDayStatusLabel(row) ?? "Settled"
}

export function WorkersBoard({ rows }: { rows: WorkerRow[] }) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [filter, setFilter] = useState<Filter>("all")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const ranked = useMemo(() => {
    return [...rows].sort((a, b) => {
      const aOpen = needsAction(a) ? 0 : 1
      const bOpen = needsAction(b) ? 0 : 1
      if (aOpen !== bOpen) return aOpen - bOpen
      return a.worker.name.localeCompare(b.worker.name)
    })
  }, [rows])

  const collectCount = ranked.filter((row) => row.net < 0).length
  const toCollect = ranked.reduce((sum, row) => sum + collectAmount(row), 0)
  const cars = ranked.reduce((sum, row) => sum + row.cars, 0)
  const earned = ranked.reduce((sum, row) => sum + row.earned, 0)

  const visible = ranked.filter((row) =>
    filter === "collect" ? row.net < 0 : true
  )

  const selected = ranked.find((row) => row.worker.id === selectedId) ?? null

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-[1.75rem] leading-9 font-medium tracking-tight sm:text-[2rem] sm:leading-10">
          Workers
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {formatRwf(toCollect)} to collect · {cars}{" "}
          {cars === 1 ? "car" : "cars"} · {formatRwf(earned)} earned
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 bg-muted p-1">
        {(
          [
            ["all", `All (${ranked.length})`],
            ["collect", `To collect (${collectCount})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cn(
              "min-h-11 px-3 text-sm font-medium",
              filter === value
                ? "bg-card text-foreground dark:bg-background"
                : "text-muted-foreground"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {message ? <p className="text-sm">{message}</p> : null}

      {ranked.length === 0 ? (
        <p className="text-sm text-muted-foreground">No workers yet.</p>
      ) : null}

      {visible.length === 0 && ranked.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing to collect right now.
        </p>
      ) : null}

      {visible.length > 0 ? (
        <div className="overflow-hidden bg-card dark:bg-secondary">
          {visible.map((row, index) => {
            const status = workerDayStatus(row)
            const collect = status === "collect"
            const pay = status === "pay"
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
                  <span className="block font-medium">{row.worker.name}</span>
                  <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                    {workerDetail(row)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {collect ? (
                    <span className="bg-primary px-2.5 py-1 text-sm font-medium text-primary-foreground">
                      Collect {formatAmount(Math.abs(row.net))}
                    </span>
                  ) : pay ? (
                    <span className="bg-primary px-2.5 py-1 text-sm font-medium text-primary-foreground">
                      Pay {formatAmount(row.net)}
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
        key={selected?.worker.id ?? "none"}
        row={selected}
        onClose={() => setSelectedId(null)}
        onMessage={setMessage}
        onRefresh={() =>
          startTransition(() => {
            router.refresh()
          })
        }
      />
    </div>
  )
}

function WorkerDetailSheet({
  row,
  onClose,
  onMessage,
  onRefresh,
}: {
  row: WorkerRow | null
  onClose: () => void
  onMessage: (message: string | null) => void
  onRefresh: () => void
}) {
  const [advanceOpen, setAdvanceOpen] = useState(false)
  const [amount, setAmount] = useState("")
  const [pending, setPending] = useState(false)
  const parsedAmount = parseRwfInput(amount)

  function resetAdvance() {
    setAdvanceOpen(false)
    setAmount("")
  }

  async function addAdvance() {
    if (!row || parsedAmount <= 0) return
    setPending(true)
    const result = await createExpense({
      type: "ADVANCE",
      amount: parsedAmount,
      workerId: row.worker.id,
    })
    setPending(false)
    if (!result.ok) {
      onMessage(result.error)
      return
    }
    onMessage(
      `${formatRwf(parsedAmount)} advance recorded for ${row.worker.name}.`
    )
    resetAdvance()
    onRefresh()
  }

  async function settle() {
    if (!row || row.net === 0) return
    setPending(true)
    const result = await settleWorker({ workerId: row.worker.id })
    setPending(false)
    if (!result.ok) {
      onMessage(result.error)
      return
    }
    onMessage(`${row.worker.name} settled.`)
    onRefresh()
    onClose()
  }

  return (
    <BottomSheet
      open={row != null}
      title={row?.worker.name ?? "Worker"}
      hideHeader
      onClose={() => {
        resetAdvance()
        onClose()
      }}
      footer={
        row ? (
          <Button
            type="button"
            className="min-h-12 w-full text-base"
            disabled={pending || row.net === 0}
            onClick={settle}
          >
            {settleLabel(row)}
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
                {row.cars === 1 ? "car" : "cars"} today
              </p>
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
              <p className="text-sm text-muted-foreground">Earned today</p>
              <p className="font-medium">{formatRwf(row.earned)}</p>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
              <p className="text-sm text-muted-foreground">
                Owner cut to remit
              </p>
              <p className="font-medium">{formatRwf(row.remittanceOwed)}</p>
            </div>
            {row.counterPayDue > 0 ? (
              <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
                <p className="text-sm text-muted-foreground">Pay at counter</p>
                <p className="font-medium">{formatRwf(row.counterPayDue)}</p>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-3">
              <p className="text-sm text-muted-foreground">Advances</p>
              <p className="font-medium">{formatRwf(row.advances)}</p>
            </div>
          </div>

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
  )
}
