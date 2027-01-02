"use client"

import { useMemo, useOptimistic, useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  updatePaymentStatus,
  updateRemittance,
  updateWashStatus,
} from "@/actions/wash-jobs"
import { BottomSheet } from "@/components/bottom-sheet"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { EquipmentAlert } from "@/components/equipment-alert"
import { Input } from "@/components/ui/field"
import { elapsedLabel } from "@/lib/dates"
import { formatRwf } from "@/lib/money"
import {
  parseEnabledPaymentMethods,
  washPaymentOptions,
  type ConfigurablePaymentMethod,
} from "@/lib/payment-methods"
import { formatPlate } from "@/lib/plate"
import {
  statusBadgeClass,
  statusTextClass,
  washPaymentTone,
  washStatusTone,
} from "@/lib/status"
import {
  fullWorkerNames,
  isStaleWash,
  isWashRemitted,
  staleWashLabel,
  washPaymentLine,
  washServiceSummary,
} from "@/lib/wash"

type PaymentStatus =
  "UNPAID" | "CASH" | "MOMO" | "AIRTEL_MONEY" | "CREDIT" | "REMITTED"

type QueueJob = {
  id: string
  plate: string
  categoryName: string
  serviceType?: "CLEANING" | "WASH"
  simonize?: boolean
  simonizePrice?: number
  chargedAmount: number
  ownerExpectedCut: number
  settlementMode: "OWNER_CUT" | "PAY_AT_COUNTER"
  status: "IN_PROGRESS" | "DONE" | "VOIDED"
  paymentStatus: PaymentStatus
  remittedAt: string | null
  startedAt: string
  completedAt?: string | null
  customerName?: string
  customerPhone?: string
  notes?: string
  workers: { workerName: string; shareAmount: number }[]
}

type Filter = "active" | "unpaid" | "done" | "all"

const FILTER_HELP: Record<Filter, string> = {
  active: "Washes still in progress",
  unpaid: "Washes that still need payment",
  done: "Washes marked done today",
  all: "Every wash logged today, including voided",
}

function isUnpaid(job: QueueJob) {
  return job.paymentStatus === "UNPAID" || job.paymentStatus === "CREDIT"
}

function matchesFilter(job: QueueJob, filter: Filter) {
  if (filter === "active") return job.status === "IN_PROGRESS"
  if (filter === "done") return job.status === "DONE"
  if (filter === "unpaid") return job.status !== "VOIDED" && isUnpaid(job)
  return true
}

export function QueueBoard({
  jobs,
  isOwner,
  outOfService = [],
  enabledPaymentMethods = parseEnabledPaymentMethods(undefined),
}: {
  jobs: QueueJob[]
  isOwner: boolean
  outOfService?: { id: string; name: string }[]
  enabledPaymentMethods?: ConfigurablePaymentMethod[]
}) {
  const [filter, setFilter] = useState<Filter>("active")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [optimisticJobs, setOptimisticJobs] = useOptimistic(
    jobs,
    (current, update: Partial<QueueJob> & { id: string }) =>
      current.map((job) => (job.id === update.id ? { ...job, ...update } : job))
  )

  const counts = useMemo(
    () => ({
      active: optimisticJobs.filter((job) => matchesFilter(job, "active"))
        .length,
      unpaid: optimisticJobs.filter((job) => matchesFilter(job, "unpaid"))
        .length,
      done: optimisticJobs.filter((job) => matchesFilter(job, "done")).length,
      all: optimisticJobs.length,
    }),
    [optimisticJobs]
  )

  const visible = useMemo(
    () => optimisticJobs.filter((job) => matchesFilter(job, filter)),
    [filter, optimisticJobs]
  )

  const selected =
    optimisticJobs.find((job) => job.id === selectedId) ??
    jobs.find((job) => job.id === selectedId) ??
    null

  function run(
    id: string,
    patch: Partial<QueueJob>,
    action: () => Promise<{ ok: boolean; error?: string }>,
    feedback?: string | { title: string; description?: string }
  ) {
    setError(null)
    startTransition(async () => {
      setOptimisticJobs({ id, ...patch })
      const result = await action()
      if (!result.ok) {
        const message = result.error ?? "Update failed."
        setError(message)
        toast.error(message)
        return
      }
      if (feedback) {
        if (typeof feedback === "string") {
          toast.success(feedback)
        } else {
          toast.success(feedback.title, {
            description: feedback.description,
          })
        }
      }
    })
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-[1.75rem] leading-9 font-medium tracking-tight sm:text-[2rem] sm:leading-10">
          Queue
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Today&apos;s washes, payments, and remittances. The Queue count shows
          washes still in progress.
        </p>
      </div>

      <EquipmentAlert items={outOfService} />

      <div className="grid gap-2">
        <div
          className="grid grid-cols-4 gap-1 bg-muted p-1"
          role="tablist"
          aria-label="Queue filters"
        >
          {(
            [
              ["active", "Active", counts.active],
              ["unpaid", "Unpaid", counts.unpaid],
              ["done", "Done", counts.done],
              ["all", "All", counts.all],
            ] as const
          ).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              aria-label={`${label} (${count})`}
              title={FILTER_HELP[value]}
              onClick={() => setFilter(value)}
              className={cn(
                "min-h-11 px-1 text-sm font-medium",
                filter === value
                  ? "bg-card text-foreground dark:bg-background"
                  : "text-muted-foreground"
              )}
            >
              {label} ({count})
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{FILTER_HELP[filter]}</p>
      </div>

      {error ? (
        <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
          {error}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">No washes in this view.</p>
      ) : (
        <div className="overflow-hidden bg-card dark:bg-secondary">
          {visible.map((job, index) => {
            const paymentTone = washPaymentTone(job)
            const stale = isStaleWash(job)
            return (
              <div
                key={job.id}
                className={cn(
                  "flex items-center gap-3 px-4 py-3",
                  index > 0 ? "border-t border-border" : ""
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(job.id)}
                  className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-base font-semibold tracking-wide">
                      {formatPlate(job.plate)}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                      <span className="break-words">
                        {job.categoryName} · {washServiceSummary(job)} ·{" "}
                        {fullWorkerNames(job.workers)} ·{" "}
                        {elapsedLabel(
                          job.startedAt,
                          job.completedAt ?? undefined
                        )}
                      </span>
                    </span>
                    {stale ? (
                      <span
                        className={cn(
                          "mt-1 inline-flex min-h-6 items-center px-2 text-xs font-medium",
                          statusBadgeClass("warning")
                        )}
                      >
                        {staleWashLabel(job)}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-medium">
                      {formatRwf(job.chargedAmount)}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 block text-sm font-medium",
                        statusTextClass(paymentTone)
                      )}
                    >
                      {washPaymentLine(job)}
                    </span>
                  </span>
                </button>
                {job.status === "IN_PROGRESS" ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 shrink-0 items-center bg-primary px-3 text-sm font-medium text-primary-foreground"
                    onClick={() =>
                      run(
                        job.id,
                        { status: "DONE" },
                        () =>
                          updateWashStatus({
                            washJobId: job.id,
                            status: "DONE",
                          }),
                        `${formatPlate(job.plate)} marked done`
                      )
                    }
                  >
                    Done
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
      )}

      <WashDetailSheet
        key={selected?.id ?? "none"}
        job={selected}
        isOwner={isOwner}
        onClose={() => setSelectedId(null)}
        onRun={run}
        enabledPaymentMethods={enabledPaymentMethods}
      />
    </div>
  )
}

function WashDetailSheet({
  job,
  isOwner,
  onClose,
  onRun,
  enabledPaymentMethods,
}: {
  job: QueueJob | null
  isOwner: boolean
  onClose: () => void
  onRun: (
    id: string,
    patch: Partial<QueueJob>,
    action: () => Promise<{ ok: boolean; error?: string }>,
    feedback?: string | { title: string; description?: string }
  ) => void
  enabledPaymentMethods: ConfigurablePaymentMethod[]
}) {
  const paymentOptions = washPaymentOptions(
    enabledPaymentMethods,
    job?.paymentStatus
  )
  const remitted = job ? isWashRemitted(job) : false
  const selectedPayment =
    job?.paymentStatus === "REMITTED" ? null : job?.paymentStatus
  const canEdit = job != null && job.status !== "VOIDED"
  const showRemittance = job?.settlementMode === "OWNER_CUT"
  const [confirmVoid, setConfirmVoid] = useState(false)
  const [voidPending, setVoidPending] = useState(false)
  const [creditCustomerName, setCreditCustomerName] = useState(
    job?.customerName ?? ""
  )
  const [creditCustomerPhone, setCreditCustomerPhone] = useState(
    job?.customerPhone ?? ""
  )
  const paid = job != null && job.paymentStatus !== "UNPAID"
  const voidWarnings = [
    job?.status === "DONE" ? "This wash is already marked done." : null,
    paid ? "This wash is already marked as paid." : null,
    remitted ? "The owner cut has already been remitted." : null,
  ].filter((warning): warning is string => Boolean(warning))

  return (
    <BottomSheet
      open={job != null}
      title={job ? formatPlate(job.plate) : "Wash"}
      hideHeader
      onClose={onClose}
      footer={
        job ? (
          <div className="grid gap-2">
            {job.status === "IN_PROGRESS" ? (
              <Button
                type="button"
                className="min-h-12 w-full text-base"
                onClick={() =>
                  onRun(
                    job.id,
                    { status: "DONE" },
                    () =>
                      updateWashStatus({ washJobId: job.id, status: "DONE" }),
                    `${formatPlate(job.plate)} marked done`
                  )
                }
              >
                Mark wash done
              </Button>
            ) : null}
            {job.status === "DONE" ? (
              <Button
                type="button"
                variant="secondary"
                className="min-h-12 w-full text-base"
                onClick={() =>
                  onRun(
                    job.id,
                    { status: "IN_PROGRESS" },
                    () =>
                      updateWashStatus({
                        washJobId: job.id,
                        status: "IN_PROGRESS",
                      }),
                    `${formatPlate(job.plate)} reopened`
                  )
                }
              >
                Reopen wash
              </Button>
            ) : null}
            {isOwner && job.status !== "VOIDED" ? (
              <button
                type="button"
                className={cn(
                  "min-h-12 w-full text-sm font-medium",
                  statusTextClass("danger")
                )}
                onClick={() => setConfirmVoid(true)}
              >
                Void wash
              </button>
            ) : null}
          </div>
        ) : null
      }
    >
      {job ? (
        <div className="grid gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-2xl font-semibold tracking-wide">
                {formatPlate(job.plate)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {job.categoryName} · {washServiceSummary(job)} ·{" "}
                {fullWorkerNames(job.workers)} ·{" "}
                {elapsedLabel(job.startedAt, job.completedAt ?? undefined)}
              </p>
              {isStaleWash(job) ? (
                <p
                  className={cn(
                    "mt-2 text-sm font-medium",
                    statusTextClass("warning")
                  )}
                >
                  {staleWashLabel(job)} · started{" "}
                  {elapsedLabel(job.startedAt, job.completedAt ?? undefined)}{" "}
                  ago
                </p>
              ) : null}
            </div>
            <span
              className={cn(
                "inline-flex min-h-7 items-center px-2.5 text-xs font-medium",
                statusBadgeClass(washStatusTone(job.status))
              )}
            >
              {job.status === "IN_PROGRESS"
                ? "Washing"
                : job.status === "DONE"
                  ? "Done"
                  : "Voided"}
            </span>
          </div>

          <div className="grid grid-cols-2 overflow-hidden bg-muted">
            <div className="px-3 py-3">
              <p className="text-sm text-muted-foreground">Charged</p>
              <p className="mt-0.5 font-medium">
                {formatRwf(job.chargedAmount)}
              </p>
            </div>
            <div className="border-l border-border px-3 py-3">
              <p className="text-sm text-muted-foreground">
                {showRemittance ? "Owner's cut" : "Settlement"}
              </p>
              <p className="mt-0.5 font-medium">
                {showRemittance
                  ? formatRwf(job.ownerExpectedCut)
                  : "Pay at counter"}
              </p>
            </div>
          </div>

          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">Payment</p>
            <div
              className={cn(
                "grid gap-1 bg-muted p-1",
                paymentOptions.length > 4 ? "grid-cols-3" : "grid-cols-4"
              )}
            >
              {paymentOptions.map((option) => {
                const selected = selectedPayment === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={!canEdit}
                    aria-pressed={selected}
                    onClick={() => {
                      if (selected) return
                      onRun(
                        job.id,
                        {
                          paymentStatus: option.value,
                          remittedAt:
                            job.paymentStatus === "REMITTED"
                              ? (job.remittedAt ?? new Date().toISOString())
                              : job.remittedAt,
                          customerName:
                            option.value === "CREDIT"
                              ? creditCustomerName
                              : job.customerName,
                          customerPhone:
                            option.value === "CREDIT"
                              ? creditCustomerPhone
                              : job.customerPhone,
                        },
                        () =>
                          updatePaymentStatus({
                            washJobId: job.id,
                            paymentStatus: option.value,
                            ...(option.value === "CREDIT"
                              ? {
                                  customerName: creditCustomerName.trim(),
                                  customerPhone: creditCustomerPhone.trim(),
                                }
                              : {}),
                          }),
                        {
                          title: `Payment updated to ${option.label}`,
                          description: formatPlate(job.plate),
                        }
                      )
                    }}
                    className={cn(
                      "min-h-11 px-1 text-sm font-medium disabled:opacity-50",
                      selected
                        ? "bg-card text-foreground dark:bg-background"
                        : "text-muted-foreground"
                    )}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
            {selectedPayment === "CREDIT" || job.paymentStatus === "CREDIT" ? (
              <div className="grid gap-3">
                <p className={cn("text-sm", statusTextClass("warning"))}>
                  Credit wash — optional who owes it:
                </p>
                <Input
                  value={creditCustomerName}
                  onChange={(event) => setCreditCustomerName(event.target.value)}
                  placeholder="Customer name"
                  maxLength={80}
                  aria-label="Credit customer name"
                />
                <Input
                  value={creditCustomerPhone}
                  onChange={(event) =>
                    setCreditCustomerPhone(event.target.value)
                  }
                  placeholder="Phone"
                  inputMode="tel"
                  maxLength={30}
                  aria-label="Credit customer phone"
                />
                {job.notes ? (
                  <p className="text-sm text-muted-foreground">{job.notes}</p>
                ) : null}
              </div>
            ) : null}
          </div>

          {showRemittance ? (
            <div className="flex items-center justify-between gap-3 bg-muted px-3 py-3">
              <div>
                <p className="font-medium">Owner&apos;s cut</p>
                <p
                  className={cn(
                    "text-sm font-medium",
                    statusTextClass(remitted ? "positive" : "warning")
                  )}
                >
                  {remitted ? "Remitted" : "Not remitted"} ·{" "}
                  {formatRwf(job.ownerExpectedCut)}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={remitted}
                disabled={!canEdit}
                onClick={() =>
                  onRun(
                    job.id,
                    {
                      remittedAt: remitted ? null : new Date().toISOString(),
                      paymentStatus:
                        remitted && job.paymentStatus === "REMITTED"
                          ? "UNPAID"
                          : job.paymentStatus,
                    },
                    () =>
                      updateRemittance({
                        washJobId: job.id,
                        remitted: !remitted,
                      }),
                    {
                      title: remitted
                        ? "Owner's cut marked not remitted"
                        : "Owner's cut marked remitted",
                      description: `${formatPlate(job.plate)} · ${formatRwf(job.ownerExpectedCut)}`,
                    }
                  )
                }
                className={cn(
                  "relative h-8 w-14 shrink-0 disabled:opacity-50",
                  remitted ? "bg-primary" : "bg-border"
                )}
              >
                <span
                  className={cn(
                    "absolute top-1 left-1 size-6 transition-transform duration-150",
                    remitted
                      ? "translate-x-6 bg-primary-foreground"
                      : "translate-x-0 bg-foreground"
                  )}
                />
                <span className="sr-only">
                  {remitted
                    ? "Owner's cut is remitted"
                    : "Mark owner's cut as remitted"}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      <ConfirmDialog
        open={confirmVoid && job != null}
        title="Void this wash?"
        description={
          job
            ? `${formatPlate(job.plate)} · ${job.categoryName} · ${washServiceSummary(job)} · ${formatRwf(job.chargedAmount)}`
            : undefined
        }
        confirmLabel="Void wash"
        pending={voidPending}
        pendingLabel="Voiding..."
        onCancel={() => {
          if (!voidPending) setConfirmVoid(false)
        }}
        onConfirm={() => {
          if (!job) return
          setVoidPending(true)
          onRun(
            job.id,
            { status: "VOIDED" },
            async () => {
              const result = await updateWashStatus({
                washJobId: job.id,
                status: "VOIDED",
              })
              setVoidPending(false)
              if (result.ok) {
                setConfirmVoid(false)
                onClose()
              }
              return result
            },
            `${formatPlate(job.plate)} voided`
          )
        }}
      >
        {voidWarnings.length > 0 ? (
          <div
            className={cn(
              "grid gap-1 bg-muted px-3 py-3 text-sm",
              statusTextClass("warning")
            )}
          >
            {voidWarnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Voiding removes this wash from totals, worker balances, and the
            active queue.
          </p>
        )}
      </ConfirmDialog>
    </BottomSheet>
  )
}
