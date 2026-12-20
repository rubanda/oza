"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createWashJob, searchVehiclesByPlate } from "@/actions/wash-jobs"
import { Badge, Card, Input, Label } from "@/components/ui/field"
import { SETTLEMENT_LABELS } from "@/lib/constants"
import { formatRwf } from "@/lib/money"
import { formatPlate, normalizePlate } from "@/lib/plate"
import { calculateWorkerShares } from "@/lib/shares"

type Category = {
  id: string
  name: string
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
}

type Worker = {
  id: string
  name: string
  commissionType: "DEFAULT" | "PERCENT" | "FIXED"
  commissionValue: number
}

type VehicleHit = {
  id: string
  plate: string
  categoryId: string | null
  visitCount: number
  categoryName: string | null
}

export function NewWashForm({
  categories,
  workers,
  defaultSettlementMode,
}: {
  categories: Category[]
  workers: Worker[]
  defaultSettlementMode: "OWNER_CUT" | "PAY_AT_COUNTER"
}) {
  const router = useRouter()
  const [plate, setPlate] = useState("")
  const [hits, setHits] = useState<VehicleHit[]>([])
  const [visitCount, setVisitCount] = useState<number | null>(null)
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "")
  const [settlementMode, setSettlementMode] = useState(defaultSettlementMode)
  const [chargedAmount, setChargedAmount] = useState(categories[0]?.basePrice ?? 0)
  const [ownerExpectedCut, setOwnerExpectedCut] = useState(
    categories[0]?.ownerCutAmount ?? 0
  )
  const [selectedWorkerIds, setSelectedWorkerIds] = useState<string[]>([])
  const [shareOverrides, setShareOverrides] = useState<Record<string, number>>({})
  const [paymentStatus, setPaymentStatus] = useState<
    "UNPAID" | "CASH" | "MOMO" | "AIRTEL_MONEY"
  >("UNPAID")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const category = categories.find((item) => item.id === categoryId) ?? categories[0]

  useEffect(() => {
    const query = normalizePlate(plate)
    if (query.length < 2) {
      setHits([])
      return
    }

    let cancelled = false
    const handle = window.setTimeout(async () => {
      const results = await searchVehiclesByPlate(query)
      if (!cancelled) setHits(results)
    }, 180)

    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [plate])

  const selectedWorkers = workers.filter((worker) =>
    selectedWorkerIds.includes(worker.id)
  )

  const autoShares = useMemo(() => {
    if (!category) return []
    return calculateWorkerShares({
      workers: selectedWorkers,
      chargedAmount,
      ownerExpectedCut,
      workerDefaultShare: category.workerDefaultShare,
      settlementMode,
    })
  }, [
    category,
    selectedWorkers,
    chargedAmount,
    ownerExpectedCut,
    settlementMode,
  ])

  function applyCategory(next: Category) {
    setCategoryId(next.id)
    setChargedAmount(next.basePrice)
    setOwnerExpectedCut(next.ownerCutAmount)
    setShareOverrides({})
  }

  function applyVehicle(hit: VehicleHit) {
    setPlate(formatPlate(hit.plate))
    setVisitCount(hit.visitCount)
    setHits([])
    const match = categories.find((item) => item.id === hit.categoryId)
    if (match) applyCategory(match)
  }

  async function onSubmit() {
    setPending(true)
    setError(null)
    setSuccess(null)

    const result = await createWashJob({
      plate,
      categoryId,
      chargedAmount,
      ownerExpectedCut,
      settlementMode,
      paymentStatus,
      workerShares: selectedWorkerIds.map((workerId) => ({
        workerId,
        shareAmount:
          shareOverrides[workerId] ??
          autoShares.find((share) => share.workerId === workerId)?.shareAmount ??
          0,
      })),
    })

    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }

    setSuccess(`${formatPlate(result.data.plate)} is in the queue.`)
    setPlate("")
    setHits([])
    setVisitCount(null)
    setSelectedWorkerIds([])
    setShareOverrides({})
    setPaymentStatus("UNPAID")
    window.scrollTo({ top: 0, behavior: "smooth" })
    router.refresh()
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-24">
      <div>
        <h1 className="font-heading text-2xl font-semibold">New wash</h1>
        <p className="text-sm text-muted-foreground">
          Log a car in a few taps. Returning plates fill themselves in.
        </p>
      </div>

      {error ? (
        <Card>
          <p className="text-sm font-medium">{error}</p>
        </Card>
      ) : null}
      {success ? (
        <Card className="border-primary">
          <p className="font-medium text-primary">{success}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Open Queue to mark it done and record payment.
          </p>
        </Card>
      ) : null}

      <Card className="relative">
        <Label htmlFor="plate">Plate number</Label>
        <Input
          id="plate"
          value={plate}
          onChange={(event) => {
            setPlate(event.target.value.toUpperCase())
            setVisitCount(null)
          }}
          placeholder="RAA 123 A"
          autoCapitalize="characters"
          autoComplete="off"
          className="mt-2 text-lg tracking-wide"
        />
        {visitCount !== null ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Returning car · {visitCount} previous visit{visitCount === 1 ? "" : "s"}
          </p>
        ) : null}
        {hits.length > 0 ? (
          <div className="absolute inset-x-4 top-[5.5rem] z-10 overflow-hidden rounded-xl border border-border bg-card">
            {hits.map((hit) => (
              <button
                key={hit.id}
                type="button"
                className="flex min-h-12 w-full items-center justify-between px-3 text-left text-sm hover:bg-muted"
                onClick={() => applyVehicle(hit)}
              >
                <span className="font-medium">{formatPlate(hit.plate)}</span>
                <span className="text-muted-foreground">
                  {hit.categoryName ?? "No category"} · {hit.visitCount} visits
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </Card>

      <div className="grid gap-3">
        {categories.map((item) => {
          const selected = item.id === categoryId
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => applyCategory(item)}
              className={cn(
                "min-h-12 rounded-2xl border px-4 py-3 text-left",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card"
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{item.name}</span>
                <span>{formatRwf(item.basePrice)}</span>
              </div>
              <p
                className={cn(
                  "mt-1 text-sm",
                  selected ? "text-primary-foreground/80" : "text-muted-foreground"
                )}
              >
                Owner cut {formatRwf(item.ownerCutAmount)}
              </p>
            </button>
          )
        })}
      </div>

      <Card className="grid gap-3">
        <div className="grid grid-cols-2 gap-2">
          {(["OWNER_CUT", "PAY_AT_COUNTER"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSettlementMode(mode)}
              className={cn(
                "min-h-12 rounded-xl border px-3 text-sm font-medium",
                settlementMode === mode
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card"
              )}
            >
              {SETTLEMENT_LABELS[mode]}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="charged">Charged amount</Label>
            <Input
              id="charged"
              type="number"
              min={0}
              value={chargedAmount}
              onChange={(event) => setChargedAmount(Number(event.target.value))}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ownerCut">Owner expected cut</Label>
            <Input
              id="ownerCut"
              type="number"
              min={0}
              value={ownerExpectedCut}
              onChange={(event) =>
                setOwnerExpectedCut(Number(event.target.value))
              }
            />
          </div>
        </div>
      </Card>

      <Card>
        <p className="font-medium">Workers</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {workers.map((worker) => {
            const selected = selectedWorkerIds.includes(worker.id)
            return (
              <button
                key={worker.id}
                type="button"
                onClick={() => {
                  setSelectedWorkerIds((current) =>
                    selected
                      ? current.filter((id) => id !== worker.id)
                      : [...current, worker.id]
                  )
                  setShareOverrides({})
                }}
                className={cn(
                  "min-h-12 rounded-full border px-4 text-sm font-medium",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card"
                )}
              >
                {worker.name}
              </button>
            )
          })}
        </div>
        {selectedWorkers.length > 0 ? (
          <div className="mt-4 grid gap-3">
            {selectedWorkers.map((worker) => {
              const auto =
                autoShares.find((share) => share.workerId === worker.id)
                  ?.shareAmount ?? 0
              return (
                <div key={worker.id} className="grid gap-2">
                  <Label htmlFor={`share-${worker.id}`}>
                    {worker.name} share
                  </Label>
                  <Input
                    id={`share-${worker.id}`}
                    type="number"
                    min={0}
                    value={shareOverrides[worker.id] ?? auto}
                    onChange={(event) =>
                      setShareOverrides((current) => ({
                        ...current,
                        [worker.id]: Number(event.target.value),
                      }))
                    }
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Select at least one worker.
          </p>
        )}
      </Card>

      <Card>
        <p className="font-medium">Upfront payment</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(
            [
              ["UNPAID", "Unpaid"],
              ["CASH", "Cash"],
              ["MOMO", "MoMo"],
              ["AIRTEL_MONEY", "Airtel"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setPaymentStatus(value)}
              className={cn(
                "min-h-12 rounded-xl border px-3 text-sm font-medium",
                paymentStatus === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-background/95 p-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button
          type="button"
          className="min-h-12 w-full text-base"
          disabled={pending || selectedWorkerIds.length === 0 || !categoryId}
          onClick={onSubmit}
        >
          {pending ? "Starting..." : "Start Wash"}
        </Button>
      </div>
    </div>
  )
}
