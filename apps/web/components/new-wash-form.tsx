"use client"

import { useEffect, useId, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createWashJob, searchVehiclesByPlate } from "@/actions/wash-jobs"
import { EquipmentAlert } from "@/components/equipment-alert"
import { PageHeader } from "@/components/site-format"
import { Input, Label } from "@/components/ui/field"
import { SETTLEMENT_LABELS } from "@/lib/constants"
import { formatRwf } from "@/lib/money"
import { formatPlate, normalizePlate } from "@/lib/plate"
import { calculateWorkerShares } from "@/lib/shares"

const choiceClass = (selected: boolean) =>
  cn(
    "min-h-12 px-3 text-sm font-medium",
    selected
      ? "bg-primary text-primary-foreground"
      : "bg-secondary text-foreground hover:bg-muted"
  )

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
  outOfService = [],
}: {
  categories: Category[]
  workers: Worker[]
  defaultSettlementMode: "OWNER_CUT" | "PAY_AT_COUNTER"
  outOfService?: { id: string; name: string }[]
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
  const [workersOpen, setWorkersOpen] = useState(false)
  const [workerQuery, setWorkerQuery] = useState("")
  const workersListId = useId()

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
  const visibleWorkers = workers.filter((worker) =>
    worker.name.toLowerCase().includes(workerQuery.trim().toLowerCase())
  )
  const selectedWorkerSummary =
    selectedWorkers.length === 0
      ? "Select workers"
      : selectedWorkers.map((worker) => worker.name).join(", ")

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

  function toggleWorker(workerId: string) {
    setSelectedWorkerIds((current) =>
      current.includes(workerId)
        ? current.filter((id) => id !== workerId)
        : [...current, workerId]
    )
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
    setWorkersOpen(false)
    setWorkerQuery("")
    window.scrollTo({ top: 0, behavior: "smooth" })
    router.refresh()
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] md:pb-24">
      <PageHeader
        label="Washes"
        title="New wash"
        description="Log a car in a few taps. Returning plates fill themselves in."
      />

      <EquipmentAlert items={outOfService} />

      {error ? (
        <p className="bg-card px-3 py-3 text-sm font-medium dark:bg-secondary">{error}</p>
      ) : null}
      {success ? (
        <div className="bg-card px-3 py-3 dark:bg-secondary">
          <p className="font-medium">{success}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Open Queue to mark it done and record payment.
          </p>
        </div>
      ) : null}

      <div className="relative grid gap-2">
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
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className="text-lg tracking-wide"
        />
        {visitCount !== null ? (
          <p className="text-sm text-muted-foreground">
            Returning car · {visitCount} previous visit{visitCount === 1 ? "" : "s"}
          </p>
        ) : null}
        {hits.length > 0 ? (
          <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden bg-card dark:bg-secondary">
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
      </div>

      <div className="grid gap-2">
        <div
          role="radiogroup"
          aria-label="Vehicle category"
          className="flex flex-wrap gap-2"
        >
          {categories.map((item) => {
            const selected = item.id === categoryId
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => applyCategory(item)}
                className={cn(
                  "inline-flex items-center gap-2",
                  choiceClass(selected)
                )}
              >
                <span>{item.name}</span>
                <span
                  className={
                    selected
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground"
                  }
                >
                  {formatRwf(item.basePrice)}
                </span>
              </button>
            )
          })}
        </div>
        {category ? (
          <p className="text-sm text-muted-foreground">
            Owner cut {formatRwf(category.ownerCutAmount)}
          </p>
        ) : null}
      </div>

      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-2">
          {(["OWNER_CUT", "PAY_AT_COUNTER"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSettlementMode(mode)}
              className={choiceClass(settlementMode === mode)}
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
              inputMode="numeric"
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
              inputMode="numeric"
              min={0}
              value={ownerExpectedCut}
              onChange={(event) =>
                setOwnerExpectedCut(Number(event.target.value))
              }
            />
          </div>
        </div>
      </div>

      <div>
        <p className="font-medium">Workers</p>
        {workers.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Add a worker before logging washes.
          </p>
        ) : (
          <>
            <button
              type="button"
              aria-expanded={workersOpen}
              aria-controls={workersListId}
              onClick={() => setWorkersOpen((open) => !open)}
              className="mt-3 flex min-h-12 w-full items-center justify-between bg-card px-3 text-left dark:bg-secondary"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {selectedWorkerSummary}
                </span>
                <span className="text-xs text-muted-foreground">
                  {selectedWorkers.length === 0
                    ? `${workers.length} available`
                    : `${selectedWorkers.length} selected`}
                </span>
              </span>
              <span aria-hidden="true" className="ml-3 text-lg leading-none">
                {workersOpen ? "▴" : "▾"}
              </span>
            </button>
            {workersOpen ? (
              <div
                id={workersListId}
                className="workers-fold mt-1 overflow-hidden bg-card dark:bg-secondary"
              >
                {workers.length > 6 ? (
                  <div className="p-2">
                    <Input
                      value={workerQuery}
                      onChange={(event) => setWorkerQuery(event.target.value)}
                      placeholder="Find a worker"
                      autoComplete="off"
                      enterKeyHint="search"
                      className="border-transparent bg-background"
                    />
                  </div>
                ) : null}
                <div
                  role="listbox"
                  aria-label="Workers"
                  aria-multiselectable="true"
                  className="max-h-64 overflow-y-auto overscroll-contain"
                >
                  {visibleWorkers.length === 0 ? (
                    <p className="px-3 py-3 text-sm text-muted-foreground">
                      No workers match that name.
                    </p>
                  ) : (
                    visibleWorkers.map((worker) => {
                      const selected = selectedWorkerIds.includes(worker.id)
                      return (
                        <button
                          key={worker.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => toggleWorker(worker.id)}
                          className={cn(
                            "flex min-h-12 w-full items-center justify-between px-3 text-left text-sm hover:bg-muted",
                            selected
                              ? "bg-primary text-primary-foreground hover:bg-primary"
                              : "bg-card text-foreground dark:bg-secondary"
                          )}
                        >
                          <span className="font-medium">{worker.name}</span>
                          <span
                            className={
                              selected
                                ? "text-primary-foreground/80"
                                : "text-muted-foreground"
                            }
                          >
                            {selected ? "Selected" : "Add"}
                          </span>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            ) : null}
          </>
        )}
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
                    inputMode="numeric"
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
        ) : workers.length > 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Select at least one worker.
          </p>
        ) : null}
      </div>

      <div>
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
              className={choiceClass(paymentStatus === value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-30 border-t border-border bg-background p-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button
          type="button"
          className="min-h-12 w-full text-base"
          disabled={pending || selectedWorkerIds.length === 0 || !categoryId}
          onClick={onSubmit}
        >
          {pending ? "Starting..." : "Start Wash"}
          <span aria-hidden="true" className="ml-1">
            ›
          </span>
        </Button>
      </div>
    </div>
  )
}
