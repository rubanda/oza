"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, ChevronRight } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { createWashJob, searchVehiclesByPlate } from "@/actions/wash-jobs"
import { BottomSheet } from "@/components/bottom-sheet"
import { EquipmentAlert } from "@/components/equipment-alert"
import { Input, Label } from "@/components/ui/field"
import { PAYMENT_LABELS, SETTLEMENT_LABELS } from "@/lib/constants"
import { formatRwf, parseRwfInput } from "@/lib/money"
import {
  parseEnabledPaymentMethods,
  washPaymentOptions,
  type ConfigurablePaymentMethod,
  type WashPaymentOption,
} from "@/lib/payment-methods"
import { formatPlate, normalizePlate } from "@/lib/plate"
import { calculateWorkerShares } from "@/lib/shares"

const QUICK_CATEGORY_LIMIT = 3
const QUICK_WORKER_LIMIT = 4

type Category = {
  id: string
  name: string
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
  uses: number
}

type Worker = {
  id: string
  name: string
  commissionType: "DEFAULT" | "PERCENT" | "FIXED"
  commissionValue: number
  activeJobs: number
}

type VehicleHit = {
  id: string
  plate: string
  categoryId: string | null
  visitCount: number
  categoryName: string | null
}

type PaymentStatus = WashPaymentOption
type SettlementMode = "OWNER_CUT" | "PAY_AT_COUNTER"

export function NewWashForm({
  categories,
  workers,
  recentVehicles,
  suggestedWorkerIds,
  defaultSettlementMode,
  outOfService = [],
  enabledPaymentMethods = parseEnabledPaymentMethods(undefined),
}: {
  categories: Category[]
  workers: Worker[]
  recentVehicles: VehicleHit[]
  suggestedWorkerIds: string[]
  defaultSettlementMode: SettlementMode
  outOfService?: { id: string; name: string }[]
  enabledPaymentMethods?: ConfigurablePaymentMethod[]
}) {
  const paymentOptions = washPaymentOptions(enabledPaymentMethods)
  const router = useRouter()
  const [, startTransition] = useTransition()
  const defaultCategory = categories[0]
  const [plate, setPlate] = useState("")
  const [hits, setHits] = useState<VehicleHit[]>([])
  const [visitCount, setVisitCount] = useState<number | null>(null)
  const [categoryId, setCategoryId] = useState(defaultCategory?.id ?? "")
  const [settlementMode, setSettlementMode] = useState(defaultSettlementMode)
  const [chargedAmount, setChargedAmount] = useState(
    defaultCategory?.basePrice ?? 0
  )
  const [ownerExpectedCut, setOwnerExpectedCut] = useState(
    defaultCategory?.ownerCutAmount ?? 0
  )
  const [selectedWorkerIds, setSelectedWorkerIds] = useState<string[]>([])
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("UNPAID")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [sheet, setSheet] = useState<
    "sizes" | "workers" | "pricing" | "payment" | null
  >(null)
  const [workerQuery, setWorkerQuery] = useState("")
  const [draftSettlement, setDraftSettlement] = useState(defaultSettlementMode)
  const [draftCharged, setDraftCharged] = useState(
    String(defaultCategory?.basePrice ?? 0)
  )
  const [draftCut, setDraftCut] = useState(
    String(defaultCategory?.ownerCutAmount ?? 0)
  )

  const category =
    categories.find((item) => item.id === categoryId) ?? defaultCategory
  const plateReady = normalizePlate(plate).length >= 3

  useEffect(() => {
    const query = normalizePlate(plate)
    if (query.length < 2 || visitCount !== null) {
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
  }, [plate, visitCount])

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

  const quickCategories = useMemo(() => {
    const top = categories.slice(0, QUICK_CATEGORY_LIMIT)
    if (top.some((item) => item.id === categoryId)) return top
    const selected = categories.find((item) => item.id === categoryId)
    if (!selected) return top
    return [selected, ...top.slice(0, QUICK_CATEGORY_LIMIT - 1)]
  }, [categories, categoryId])

  const hiddenCategoryCount = Math.max(
    0,
    categories.length - quickCategories.length
  )

  const quickWorkers = useMemo(() => {
    const suggested = suggestedWorkerIds
      .map((id) => workers.find((worker) => worker.id === id))
      .filter((worker): worker is Worker => Boolean(worker))
    const selectedMissing = selectedWorkers.filter(
      (worker) => !suggested.some((item) => item.id === worker.id)
    )
    const combined = [...selectedMissing, ...suggested]
    if (workers.length <= QUICK_WORKER_LIMIT) return workers
    return combined.slice(0, QUICK_WORKER_LIMIT)
  }, [selectedWorkers, suggestedWorkerIds, workers])

  const visibleSheetWorkers = workers.filter((worker) =>
    worker.name.toLowerCase().includes(workerQuery.trim().toLowerCase())
  )
  const freeWorkers = visibleSheetWorkers.filter(
    (worker) => worker.activeJobs === 0
  )
  const busyWorkers = visibleSheetWorkers.filter(
    (worker) => worker.activeJobs > 0
  )

  function applyCategory(next: Category) {
    setCategoryId(next.id)
    setChargedAmount(next.basePrice)
    setOwnerExpectedCut(next.ownerCutAmount)
  }

  function toggleWorker(workerId: string) {
    setSelectedWorkerIds((current) =>
      current.includes(workerId)
        ? current.filter((id) => id !== workerId)
        : [...current, workerId]
    )
  }

  function applyVehicle(hit: VehicleHit) {
    setPlate(formatPlate(hit.plate))
    setVisitCount(hit.visitCount)
    setHits([])
    const match = categories.find((item) => item.id === hit.categoryId)
    if (match) applyCategory(match)
  }

  function openPricing() {
    setDraftSettlement(settlementMode)
    setDraftCharged(String(chargedAmount))
    setDraftCut(String(ownerExpectedCut))
    setSheet("pricing")
  }

  function applyPricing() {
    const nextCharged = parseRwfInput(draftCharged)
    const nextCut = parseRwfInput(draftCut)
    if (draftSettlement === "OWNER_CUT" && nextCut > nextCharged) {
      setError("Owner cut cannot be higher than the charged amount.")
      return
    }
    setError(null)
    setSettlementMode(draftSettlement)
    setChargedAmount(nextCharged)
    setOwnerExpectedCut(
      draftSettlement === "OWNER_CUT"
        ? nextCut
        : (category?.ownerCutAmount ?? 0)
    )
    setSheet(null)
  }

  function resetPricingDraft() {
    if (!category) return
    setDraftSettlement(defaultSettlementMode)
    setDraftCharged(String(category.basePrice))
    setDraftCut(String(category.ownerCutAmount))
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
          autoShares.find((share) => share.workerId === workerId)
            ?.shareAmount ?? 0,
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
    setPaymentStatus("UNPAID")
    setSettlementMode(defaultSettlementMode)
    if (defaultCategory) applyCategory(defaultCategory)
    setSheet(null)
    setWorkerQuery("")
    window.scrollTo({ top: 0, behavior: "smooth" })
    startTransition(() => {
      router.refresh()
    })
  }

  const startHint = !plateReady
    ? "Enter a plate number to continue"
    : selectedWorkerIds.length === 0
      ? "Select a worker to continue"
      : null

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-[calc(9rem+env(safe-area-inset-bottom,0px))] md:pb-24">
      <div>
        <h1 className="text-[1.75rem] leading-9 font-medium tracking-tight sm:text-[2rem] sm:leading-10">
          New wash
        </h1>
      </div>

      <EquipmentAlert items={outOfService} />

      {error ? (
        <p className="bg-card px-3 py-3 text-sm font-medium dark:bg-secondary">
          {error}
        </p>
      ) : null}
      {success ? (
        <div className="bg-card px-3 py-3 dark:bg-secondary">
          <p className="font-medium">{success}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Open Queue to mark it done and record payment.
          </p>
        </div>
      ) : null}

      <div className="grid gap-3">
        <div className="relative">
          <Label htmlFor="plate" className="sr-only">
            Plate number
          </Label>
          <Input
            id="plate"
            value={plate}
            onChange={(event) => {
              setPlate(event.target.value.toUpperCase())
              setVisitCount(null)
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && hits[0]) {
                event.preventDefault()
                applyVehicle(hits[0])
              }
            }}
            placeholder="RAA 123 A"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            autoFocus
            className="min-h-14 text-lg tracking-wide"
          />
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
                    {hit.categoryName ?? "No category"} · {hit.visitCount} visit
                    {hit.visitCount === 1 ? "" : "s"}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {visitCount !== null ? (
          <p className="text-sm text-muted-foreground">
            Returning car · {visitCount} previous visit
            {visitCount === 1 ? "" : "s"}
          </p>
        ) : null}
        {recentVehicles.length > 0 && hits.length === 0 && !plateReady ? (
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">Recent plates</p>
            <div className="flex flex-wrap gap-2">
              {recentVehicles.map((vehicle) => (
                <button
                  key={vehicle.id}
                  type="button"
                  onClick={() => applyVehicle(vehicle)}
                  className="inline-flex min-h-12 items-center gap-2 bg-card px-3 text-sm dark:bg-secondary"
                >
                  <span className="font-medium">
                    {formatPlate(vehicle.plate)}
                  </span>
                  {vehicle.categoryName ? (
                    <span className="text-muted-foreground">
                      · {vehicle.categoryName}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {plateReady ? (
        <div className="wash-reveal grid gap-6">
          <section className="grid gap-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Vehicle size</p>
              <p className="text-sm text-muted-foreground">
                {categories.length} option{categories.length === 1 ? "" : "s"}
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Vehicle size"
              className="grid grid-cols-2 gap-2"
            >
              {quickCategories.map((item) => {
                const selected = item.id === categoryId
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => applyCategory(item)}
                    className={cn(
                      "flex min-h-16 flex-col items-start justify-center px-3 text-left",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-card text-foreground dark:bg-secondary"
                    )}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="font-medium">{item.name}</span>
                      {selected ? (
                        <Check className="size-4" aria-hidden="true" />
                      ) : null}
                    </span>
                    <span
                      className={
                        selected
                          ? "text-sm text-primary-foreground/80"
                          : "text-sm text-muted-foreground"
                      }
                    >
                      {formatRwf(item.basePrice)}
                    </span>
                  </button>
                )
              })}
              {hiddenCategoryCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setSheet("sizes")}
                  className="flex min-h-16 items-center justify-between bg-card px-3 text-left dark:bg-secondary"
                >
                  <span>
                    <span className="block font-medium">
                      More ({hiddenCategoryCount})
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {categories
                        .filter(
                          (item) =>
                            !quickCategories.some(
                              (quick) => quick.id === item.id
                            )
                        )
                        .slice(0, 3)
                        .map((item) => item.name)
                        .join(", ")}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </div>
          </section>

          <section className="grid gap-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Assign worker</p>
              {selectedWorkerIds.length > 0 ? (
                <p className="text-sm text-muted-foreground">
                  {selectedWorkerIds.length} selected
                </p>
              ) : null}
            </div>
            {workers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Add a worker before logging washes.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {quickWorkers.map((worker) => {
                  const selected = selectedWorkerIds.includes(worker.id)
                  return (
                    <button
                      key={worker.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleWorker(worker.id)}
                      className={cn(
                        "inline-flex min-h-12 items-center gap-2 px-3 text-sm font-medium",
                        selected
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-foreground dark:bg-secondary"
                      )}
                    >
                      {selected ? (
                        <Check className="size-4" aria-hidden="true" />
                      ) : null}
                      {worker.name}
                    </button>
                  )
                })}
                {workers.length > QUICK_WORKER_LIMIT ? (
                  <button
                    type="button"
                    onClick={() => setSheet("workers")}
                    className="inline-flex min-h-12 items-center bg-card px-3 text-sm font-medium dark:bg-secondary"
                  >
                    + All ({workers.length})
                  </button>
                ) : null}
              </div>
            )}
          </section>

          <section className="overflow-hidden bg-card dark:bg-secondary">
            <button
              type="button"
              onClick={openPricing}
              className="flex min-h-14 w-full items-center justify-between gap-3 px-3 text-left"
            >
              <span className="text-sm font-medium">
                {formatRwf(chargedAmount)}
                {settlementMode === "OWNER_CUT"
                  ? ` · Owner's cut (${new Intl.NumberFormat("en-RW").format(ownerExpectedCut)})`
                  : ` · ${SETTLEMENT_LABELS[settlementMode]}`}
              </span>
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                Customize
                <ChevronRight className="size-4" aria-hidden="true" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSheet("payment")}
              className="flex min-h-14 w-full items-center justify-between gap-3 border-t border-border px-3 text-left"
            >
              <span className="text-sm font-medium">
                Payment: {PAYMENT_LABELS[paymentStatus]}
              </span>
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                {paymentStatus === "UNPAID" ? "Paid upfront?" : "Change"}
                <ChevronRight className="size-4" aria-hidden="true" />
              </span>
            </button>
          </section>
        </div>
      ) : null}

      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-30 border-t border-border bg-background p-3 md:static md:border-0 md:bg-transparent md:p-0">
        {startHint ? (
          <p className="mb-2 text-center text-sm text-muted-foreground">
            {startHint}
          </p>
        ) : null}
        <Button
          type="button"
          className="min-h-12 w-full text-base"
          disabled={
            pending ||
            selectedWorkerIds.length === 0 ||
            !categoryId ||
            !plateReady
          }
          onClick={onSubmit}
        >
          {pending
            ? "Starting..."
            : plateReady
              ? `Start Wash · ${formatRwf(chargedAmount)}`
              : "Start Wash"}
        </Button>
      </div>

      <BottomSheet
        open={sheet === "sizes"}
        title="Vehicle size"
        actionLabel="Done"
        onClose={() => setSheet(null)}
      >
        <div className="grid gap-4">
          <SizeGroup
            label="Popular"
            items={categories.filter((item) => item.uses > 0).slice(0, 3)}
            categoryId={categoryId}
            settlementMode={settlementMode}
            onSelect={(item) => {
              applyCategory(item)
              setSheet(null)
            }}
          />
          <SizeGroup
            label={
              categories.some((item) => item.uses > 0)
                ? "More sizes"
                : "All sizes"
            }
            items={
              categories.some((item) => item.uses > 0)
                ? categories.filter(
                    (item) =>
                      !categories
                        .filter((entry) => entry.uses > 0)
                        .slice(0, 3)
                        .some((popular) => popular.id === item.id)
                  )
                : categories
            }
            categoryId={categoryId}
            settlementMode={settlementMode}
            onSelect={(item) => {
              applyCategory(item)
              setSheet(null)
            }}
          />
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === "workers"}
        title="All workers"
        actionLabel="Clear all"
        onAction={() => setSelectedWorkerIds([])}
        onClose={() => {
          setSheet(null)
          setWorkerQuery("")
        }}
        footer={
          <Button
            type="button"
            className="min-h-12 w-full text-base"
            onClick={() => {
              setSheet(null)
              setWorkerQuery("")
            }}
          >
            Done
            {selectedWorkerIds.length > 0
              ? ` (${selectedWorkerIds.length} selected)`
              : ""}
          </Button>
        }
      >
        <div className="grid gap-4">
          {workers.length > 6 ? (
            <Input
              value={workerQuery}
              onChange={(event) => setWorkerQuery(event.target.value)}
              placeholder={`Search ${workers.length} workers...`}
              autoComplete="off"
              enterKeyHint="search"
            />
          ) : null}
          <WorkerGroup
            label={busyWorkers.length > 0 ? "Free" : undefined}
            workers={freeWorkers}
            selectedWorkerIds={selectedWorkerIds}
            onToggle={toggleWorker}
          />
          <WorkerGroup
            label={
              busyWorkers.length > 0
                ? `Currently washing (${busyWorkers.length})`
                : undefined
            }
            workers={busyWorkers}
            selectedWorkerIds={selectedWorkerIds}
            onToggle={toggleWorker}
          />
          {visibleSheetWorkers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No workers match that name.
            </p>
          ) : null}
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === "pricing"}
        title="Customize pricing"
        actionLabel="Cancel"
        onClose={() => setSheet(null)}
        footer={
          <Button
            type="button"
            className="min-h-12 w-full text-base"
            onClick={applyPricing}
          >
            Apply
          </Button>
        }
      >
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2 bg-muted p-1">
            {(["OWNER_CUT", "PAY_AT_COUNTER"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDraftSettlement(mode)}
                className={cn(
                  "min-h-12 px-3 text-sm font-medium",
                  draftSettlement === mode
                    ? "bg-card text-foreground dark:bg-secondary"
                    : "text-muted-foreground"
                )}
              >
                {SETTLEMENT_LABELS[mode]}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="charged">Charged amount (RWF)</Label>
              <Input
                id="charged"
                inputMode="numeric"
                value={draftCharged}
                onChange={(event) => setDraftCharged(event.target.value)}
              />
            </div>
            {draftSettlement === "OWNER_CUT" ? (
              <div className="grid gap-2">
                <Label htmlFor="ownerCut">Owner expected cut</Label>
                <Input
                  id="ownerCut"
                  inputMode="numeric"
                  value={draftCut}
                  onChange={(event) => setDraftCut(event.target.value)}
                />
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={resetPricingDraft}
            className="justify-self-end text-sm text-muted-foreground"
          >
            Reset default
          </button>
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === "payment"}
        title="Payment"
        actionLabel="Done"
        onClose={() => setSheet(null)}
      >
        <div className="grid gap-2">
          {paymentOptions.map((option) => {
            const selected = paymentStatus === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setPaymentStatus(option.value)
                  setSheet(null)
                }}
                className={cn(
                  "flex min-h-12 items-center justify-between px-3 text-left text-sm font-medium",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-card dark:bg-secondary"
                )}
              >
                {option.label}
                {selected ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : null}
              </button>
            )
          })}
        </div>
      </BottomSheet>
    </div>
  )
}

function SizeGroup({
  label,
  items,
  categoryId,
  settlementMode,
  onSelect,
}: {
  label: string
  items: Category[]
  categoryId: string
  settlementMode: SettlementMode
  onSelect: (category: Category) => void
}) {
  if (items.length === 0) return null

  return (
    <div className="grid gap-2">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <div className="overflow-hidden bg-card dark:bg-secondary">
        {items.map((item, index) => {
          const selected = item.id === categoryId
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className={cn(
                "flex min-h-14 w-full items-center justify-between gap-3 px-3 text-left",
                index > 0 ? "border-t border-border" : ""
              )}
            >
              <span>
                <span className="block font-medium">{item.name}</span>
                <span className="text-sm text-muted-foreground">
                  {formatRwf(item.basePrice)}
                  {settlementMode === "OWNER_CUT"
                    ? ` · Cut ${new Intl.NumberFormat("en-RW").format(item.ownerCutAmount)}`
                    : ""}
                </span>
              </span>
              <span
                className={cn(
                  "flex size-6 items-center justify-center",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "border border-border"
                )}
              >
                {selected ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : null}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function WorkerGroup({
  label,
  workers,
  selectedWorkerIds,
  onToggle,
}: {
  label?: string
  workers: Worker[]
  selectedWorkerIds: string[]
  onToggle: (workerId: string) => void
}) {
  if (workers.length === 0) return null

  return (
    <div className="grid gap-2">
      {label ? (
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {label}
        </p>
      ) : null}
      <div className="overflow-hidden bg-card dark:bg-secondary">
        {workers.map((worker, index) => {
          const selected = selectedWorkerIds.includes(worker.id)
          return (
            <button
              key={worker.id}
              type="button"
              onClick={() => onToggle(worker.id)}
              className={cn(
                "flex min-h-12 w-full items-center justify-between gap-3 px-3 text-left",
                index > 0 ? "border-t border-border" : ""
              )}
            >
              <span className="font-medium">{worker.name}</span>
              <span className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {worker.activeJobs === 0
                    ? "Free"
                    : `${worker.activeJobs} car${worker.activeJobs === 1 ? "" : "s"}`}
                </span>
                <span
                  className={cn(
                    "flex size-6 items-center justify-center",
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "border border-border"
                  )}
                >
                  {selected ? (
                    <Check className="size-3.5" aria-hidden="true" />
                  ) : null}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
