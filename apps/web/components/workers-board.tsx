"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { settleWorker } from "@/actions/workers"
import { PageHeader } from "@/components/site-format"
import { Badge } from "@/components/ui/field"
import { formatRwf } from "@/lib/money"

type WorkerRow = {
  worker: { id: string; name: string; phone: string; isActive: boolean }
  cars: number
  earned: number
  remittanceOwed: number
  advances: number
  net: number
}

export function WorkersBoard({ rows }: { rows: WorkerRow[] }) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        label="Crew"
        title="Workers"
        description="Today's cars, earnings, remittances, and advances."
      />
      {message ? <p className="text-sm">{message}</p> : null}
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No workers yet.</p>
      ) : null}
      {rows.map((row) => {
        const collect = row.net < 0
        const amount = Math.abs(row.net)
        return (
          <div
            key={row.worker.id}
            className="grid gap-3 bg-card p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-medium">{row.worker.name}</p>
                <p className="text-sm text-muted-foreground">
                  {row.worker.phone || "No phone"} · {row.cars}{" "}
                  {row.cars === 1 ? "car" : "cars"}
                </p>
              </div>
              <Badge tone={amount === 0 ? "muted" : "accent"}>
                {amount === 0
                  ? "Settled"
                  : collect
                    ? `Collect ${formatRwf(amount)}`
                    : `Pay ${formatRwf(amount)}`}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div>
                <p className="text-muted-foreground">Earned</p>
                <p className="font-medium">{formatRwf(row.earned)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Remit</p>
                <p className="font-medium">{formatRwf(row.remittanceOwed)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Advances</p>
                <p className="font-medium">{formatRwf(row.advances)}</p>
              </div>
            </div>
            <Button
              type="button"
              className="min-h-12"
              onClick={async () => {
                const result = await settleWorker({ workerId: row.worker.id })
                setMessage(
                  result.ok
                    ? `${row.worker.name} settled.`
                    : result.error
                )
                router.refresh()
              }}
            >
              Settle worker
            </Button>
          </div>
        )
      })}
    </div>
  )
}
