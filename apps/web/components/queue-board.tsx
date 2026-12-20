"use client"

import { useMemo, useOptimistic, useState, useTransition } from "react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { updatePaymentStatus, updateWashStatus } from "@/actions/wash-jobs"
import { EquipmentAlert } from "@/components/equipment-alert"
import { PageHeader } from "@/components/site-format"
import { Badge } from "@/components/ui/field"
import { PAYMENT_LABELS, SETTLEMENT_LABELS } from "@/lib/constants"
import { elapsedLabel } from "@/lib/dates"
import { formatRwf } from "@/lib/money"
import { formatPlate } from "@/lib/plate"

type QueueJob = {
  id: string
  plate: string
  categoryName: string
  chargedAmount: number
  ownerExpectedCut: number
  settlementMode: "OWNER_CUT" | "PAY_AT_COUNTER"
  status: "IN_PROGRESS" | "DONE" | "VOIDED"
  paymentStatus:
    | "UNPAID"
    | "CASH"
    | "MOMO"
    | "AIRTEL_MONEY"
    | "CREDIT"
    | "REMITTED"
  startedAt: string
  workers: { workerName: string; shareAmount: number }[]
}

type Filter = "active" | "pending" | "done" | "all"

export function QueueBoard({
  jobs,
  isOwner,
  outOfService = [],
}: {
  jobs: QueueJob[]
  isOwner: boolean
  outOfService?: { id: string; name: string }[]
}) {
  const [filter, setFilter] = useState<Filter>("active")
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [optimisticJobs, setOptimisticJobs] = useOptimistic(
    jobs,
    (current, update: Partial<QueueJob> & { id: string }) =>
      current.map((job) => (job.id === update.id ? { ...job, ...update } : job))
  )

  const visible = useMemo(() => {
    return optimisticJobs.filter((job) => {
      if (filter === "active") {
        return (
          job.status === "IN_PROGRESS" ||
          (job.status === "DONE" &&
            (job.paymentStatus === "UNPAID" ||
              job.paymentStatus === "CREDIT" ||
              (job.settlementMode === "OWNER_CUT" &&
                job.paymentStatus !== "REMITTED")))
        )
      }
      if (filter === "done") return job.status === "DONE"
      if (filter === "pending") {
        return (
          job.status !== "VOIDED" &&
          (job.paymentStatus === "UNPAID" ||
            job.paymentStatus === "CREDIT" ||
            (job.settlementMode === "OWNER_CUT" &&
              job.paymentStatus !== "REMITTED"))
        )
      }
      return true
    })
  }, [filter, optimisticJobs])

  function run(
    id: string,
    patch: Partial<QueueJob>,
    action: () => Promise<{ ok: boolean; error?: string }>
  ) {
    setError(null)
    startTransition(async () => {
      setOptimisticJobs({ id, ...patch })
      const result = await action()
      if (!result.ok) setError(result.error ?? "Update failed.")
    })
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        label="Payments"
        title="Queue"
        description="Today's washes, payments, and remittances."
      />

      <EquipmentAlert items={outOfService} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ["active", "Active"],
            ["pending", "Unpaid"],
            ["done", "Done"],
            ["all", "All today"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cn(
              "min-h-12 px-3 text-sm font-medium",
              filter === value
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-foreground hover:bg-muted"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? <p className="text-sm">{error}</p> : null}

      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">No washes in this view.</p>
      ) : null}

      {visible.map((job) => (
        <div
          key={job.id}
          className="grid gap-3 bg-card p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-lg font-semibold tracking-wide">
                {formatPlate(job.plate)}
              </p>
              <p className="text-sm text-muted-foreground">
                {job.categoryName} · {elapsedLabel(job.startedAt)}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Badge tone={job.status === "IN_PROGRESS" ? "accent" : "muted"}>
                {job.status === "IN_PROGRESS"
                  ? "Washing"
                  : job.status === "DONE"
                    ? "Done"
                    : "Voided"}
              </Badge>
              <Badge>{PAYMENT_LABELS[job.paymentStatus]}</Badge>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {job.workers.map((worker) => worker.workerName).join(", ") ||
              "No workers"}
          </p>
          <div className="flex flex-wrap gap-2 text-sm">
            <span>{SETTLEMENT_LABELS[job.settlementMode]}</span>
            <span>Charged {formatRwf(job.chargedAmount)}</span>
            <span>Owner {formatRwf(job.ownerExpectedCut)}</span>
          </div>
          {job.status !== "VOIDED" ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {job.status === "IN_PROGRESS" ? (
                <Button
                  type="button"
                  className="min-h-12"
                  onClick={() =>
                    run(job.id, { status: "DONE" }, () =>
                      updateWashStatus({ washJobId: job.id, status: "DONE" })
                    )
                  }
                >
                  Mark done
                </Button>
              ) : null}
              {job.paymentStatus === "UNPAID" || job.paymentStatus === "CREDIT" ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-12"
                    onClick={() =>
                      run(job.id, { paymentStatus: "CASH" }, () =>
                        updatePaymentStatus({
                          washJobId: job.id,
                          paymentStatus: "CASH",
                        })
                      )
                    }
                  >
                    Cash
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-12"
                    onClick={() =>
                      run(job.id, { paymentStatus: "MOMO" }, () =>
                        updatePaymentStatus({
                          washJobId: job.id,
                          paymentStatus: "MOMO",
                        })
                      )
                    }
                  >
                    MoMo
                  </Button>
                </>
              ) : null}
              {job.settlementMode === "OWNER_CUT" &&
              job.paymentStatus !== "REMITTED" ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-12"
                  onClick={() =>
                    run(job.id, { paymentStatus: "REMITTED" }, () =>
                      updatePaymentStatus({
                        washJobId: job.id,
                        paymentStatus: "REMITTED",
                      })
                    )
                  }
                >
                  Remitted
                </Button>
              ) : null}
              {isOwner ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-12"
                  onClick={() =>
                    run(job.id, { status: "VOIDED" }, () =>
                      updateWashStatus({ washJobId: job.id, status: "VOIDED" })
                    )
                  }
                >
                  Void
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}
