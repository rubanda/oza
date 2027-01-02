"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Check, ChevronRight } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { quickCreateVehicleCategory } from "@/actions/settings"
import { createWashJob } from "@/actions/wash-jobs"
import { BottomSheet } from "@/components/bottom-sheet"
import { EquipmentAlert } from "@/components/equipment-alert"
import { Input, Label } from "@/components/ui/field"
import {
  computeWashServicePricing,
  type SimonizePricing,
} from "@/lib/category-pricing"
import {
  DEFAULT_SIMONIZE_PRICING,
  PAYMENT_LABELS,
  SETTLEMENT_LABELS,
  WASH_SERVICE_LABELS,
  WASH_SERVICE_TYPES,
  type WashServiceType,
} from "@/lib/constants"
import { formatAmount, formatRwf, parseRwfInput } from "@/lib/money"
import {
  parseEnabledPaymentMethods,
  washPaymentOptions,
  type ConfigurablePaymentMethod,
  type WashPaymentOption,
} from "@/lib/payment-methods"
import { formatPlate, normalizePlate } from "@/lib/plate"
import { calculateWorkerShares } from "@/lib/shares"
import {
  VEHICLE_SIZE_CATEGORIES,
  VEHICLE_SIZE_LABELS,
  defaultAllowsSimonize,
  matchesVehicleSearch,
  normalizeVehicleName,
  resolveSizeTierPricing,
  type VehicleSizeCategory,
} from "@/lib/vehicle-catalog"
import { statusTextClass } from "@/lib/status"
import { washServiceSummary } from "@/lib/wash"

const QUICK_CATEGORY_LIMIT = 3
const QUICK_WORKER_LIMIT = 4
const PLATE_LOOKUP_DEBOUNCE_MS = 250

type Category = {
  id: string
  name: string
  make?: string
  model?: string
  sizeCategory?: VehicleSizeCategory | null
  typicalCapacityOrBody?: string
  vehicleType?: string
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
  cleaningPrice?: number
  cleaningOwnerCut?: number
  cleaningWorkerShare?: number
  allowsSimonize?: boolean
  uses: number
}

type NormalizedCategory = {
  id: string
  name: string
  make: string
  model: string
  sizeCategory: VehicleSizeCategory | null
  typicalCapacityOrBody: string
  vehicleType: string
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
  cleaningPrice: number
  cleaningOwnerCut: number
  cleaningWorkerShare: number
  allowsSimonize: boolean
  uses: number
}

function normalizeCategory(category: Category): NormalizedCategory {
  const cleaningPrice =
    category.cleaningPrice ??
    (category.basePrice >= 2000
      ? category.basePrice - 1000
      : category.basePrice)
  const cleaningOwnerCut =
    category.cleaningOwnerCut ?? Math.floor(cleaningPrice / 2)
  const cleaningWorkerShare =
    category.cleaningWorkerShare ?? cleaningPrice - cleaningOwnerCut

  return {
    ...category,
    make: category.make ?? "",
    model: category.model ?? "",
    sizeCategory: category.sizeCategory ?? null,
    typicalCapacityOrBody: category.typicalCapacityOrBody ?? "",
    vehicleType: category.vehicleType ?? "",
    cleaningPrice,
    cleaningOwnerCut,
    cleaningWorkerShare,
    allowsSimonize: category.allowsSimonize ?? true,
  }
}

type Worker = {
  id: string
  name: string
  phone?: string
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
  categories: rawCategories,
  workers,
  recentVehicles,
  suggestedWorkerIds,
  defaultSettlementMode,
  simonizePricing = DEFAULT_SIMONIZE_PRICING,
  outOfService = [],
  enabledPaymentMethods = parseEnabledPaymentMethods(undefined),
}: {
  categories: Category[]
  workers: Worker[]
  recentVehicles: VehicleHit[]
  suggestedWorkerIds: string[]
  defaultSettlementMode: SettlementMode
  simonizePricing?: SimonizePricing
  outOfService?: { id: string; name: string }[]
  enabledPaymentMethods?: ConfigurablePaymentMethod[]
}) {
  const router = useRouter()
  const [createdCategories, setCreatedCategories] = useState<
    NormalizedCategory[]
  >([])
  const categories = useMemo(() => {
    const normalized = rawCategories.map(normalizeCategory)
    const seen = new Set(normalized.map((item) => item.id))
    const extras = createdCategories.filter((item) => !seen.has(item.id))
    return [...normalized, ...extras]
  }, [rawCategories, createdCategories])
  const paymentOptions = washPaymentOptions(enabledPaymentMethods)

  const [plate, setPlate] = useState("")
  const [hits, setHits] = useState<VehicleHit[]>([])
  const [visitCount, setVisitCount] = useState<number | null>(null)
  const [categoryId, setCategoryId] = useState("")
  const [serviceType, setServiceType] = useState<WashServiceType>("WASH")
  const [simonize, setSimonize] = useState(false)
  const [chargedAmount, setChargedAmount] = useState(0)
  const [ownerExpectedCut, setOwnerExpectedCut] = useState(0)
  const [customWorkerShare, setCustomWorkerShare] = useState<number | null>(
    null
  )
  const [selectedWorkerIds, setSelectedWorkerIds] = useState<string[]>([])
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("UNPAID")
  const [customerOpen, setCustomerOpen] = useState(false)
  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [customerNote, setCustomerNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [lookingUpPlate, setLookingUpPlate] = useState(false)
  const [sheet, setSheet] = useState<
    "sizes" | "workers" | "pricing" | "payment" | null
  >(null)
  const [categoryQuery, setCategoryQuery] = useState("")
  const [categorySizeFilter, setCategorySizeFilter] = useState<
    "ALL" | VehicleSizeCategory
  >("ALL")
  const [quickCreateSize, setQuickCreateSize] =
    useState<VehicleSizeCategory | null>(null)
  const [quickCreatePending, setQuickCreatePending] = useState(false)
  const [quickCreateError, setQuickCreateError] = useState<string | null>(null)
  const [workerQuery, setWorkerQuery] = useState("")
  const [draftCharged, setDraftCharged] = useState("0")
  const [draftWorkerShare, setDraftWorkerShare] = useState("0")

  const category = categories.find((item) => item.id === categoryId)
  const plateReady = normalizePlate(plate).length >= 3
  const allowsSimonize = Boolean(category?.allowsSimonize)
  const effectiveSimonize = Boolean(simonize && allowsSimonize)
  const applyVehicleRef = useRef<(hit: VehicleHit) => void>(() => undefined)
  const duplicateWorkerNames = useMemo(() => {
    const counts = new Map<string, number>()
    for (const worker of workers) {
      const key = worker.name.trim().toLowerCase()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return new Set(
      [...counts.entries()]
        .filter(([, count]) => count > 1)
        .map(([name]) => name)
    )
  }, [workers])

  useEffect(() => {
    const query = normalizePlate(plate)
    if (query.length < 2 || visitCount !== null) {
      setHits([])
      setLookingUpPlate(false)
      return
    }

    const localExact = recentVehicles.find(
      (vehicle) => normalizePlate(vehicle.plate) === query
    )
    if (localExact) {
      applyVehicleRef.current(localExact)
      setLookingUpPlate(false)
      return
    }

    let cancelled = false
    const controller = new AbortController()
    setLookingUpPlate(true)
    const handle = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/vehicles/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal }
        )
        if (!response.ok) {
          if (!cancelled) setHits([])
          return
        }
        const results = (await response.json()) as VehicleHit[]
        if (cancelled) return
        const exact = results.find(
          (hit) => normalizePlate(hit.plate) === query
        )
        if (exact) {
          applyVehicleRef.current(exact)
          return
        }
        setHits(results)
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return
        }
        if (!cancelled) setHits([])
      } finally {
        if (!cancelled) setLookingUpPlate(false)
      }
    }, PLATE_LOOKUP_DEBOUNCE_MS)

    return () => {
      cancelled = true
      controller.abort()
      window.clearTimeout(handle)
    }
  }, [plate, recentVehicles, visitCount])

  const servicePricing = useMemo(() => {
    if (!category) {
      return {
        chargedAmount: 0,
        ownerExpectedCut: 0,
        workerDefaultShare: 0,
        appliedSimonize: false,
        appliedSimonizePrice: 0,
      }
    }
    return computeWashServicePricing({
      category,
      serviceType,
      simonize: effectiveSimonize,
      simonizePricing,
    })
  }, [category, serviceType, effectiveSimonize, simonizePricing])

  const selectedWorkers = workers.filter((worker) =>
    selectedWorkerIds.includes(worker.id)
  )
  const autoShares = useMemo(() => {
    if (!category) return []
    return calculateWorkerShares({
      workers: selectedWorkers,
      chargedAmount,
      ownerExpectedCut,
      workerDefaultShare: servicePricing.workerDefaultShare,
      settlementMode: defaultSettlementMode,
      workerShareOverride: customWorkerShare,
    })
  }, [
    category,
    selectedWorkers,
    chargedAmount,
    ownerExpectedCut,
    servicePricing.workerDefaultShare,
    defaultSettlementMode,
    customWorkerShare,
  ])

  const effectiveWorkerTotal = useMemo(() => {
    if (customWorkerShare != null) return customWorkerShare
    if (selectedWorkers.length > 0) {
      return autoShares.reduce((sum, share) => sum + share.shareAmount, 0)
    }
    if (defaultSettlementMode === "OWNER_CUT") {
      return Math.max(0, chargedAmount - ownerExpectedCut)
    }
    return servicePricing.workerDefaultShare
  }, [
    customWorkerShare,
    selectedWorkers.length,
    autoShares,
    defaultSettlementMode,
    chargedAmount,
    ownerExpectedCut,
    servicePricing.workerDefaultShare,
  ])

  const workerShareInvalid = effectiveWorkerTotal > chargedAmount
  const effectiveOwnerCut = Math.max(0, chargedAmount - effectiveWorkerTotal)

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

  const hasCategorySizes = useMemo(
    () => categories.some((item) => item.sizeCategory !== null),
    [categories]
  )

  const visibleSheetCategories = useMemo(() => {
    return categories.filter((item) => {
      if (
        categorySizeFilter !== "ALL" &&
        item.sizeCategory !== categorySizeFilter
      ) {
        return false
      }
      return matchesVehicleSearch(item, categoryQuery)
    })
  }, [categories, categoryQuery, categorySizeFilter])

  const normalizedCategoryQuery = normalizeVehicleName(categoryQuery)
  const otherSizeMatches = useMemo(() => {
    if (categorySizeFilter === "ALL" || visibleSheetCategories.length > 0) {
      return []
    }
    return categories.filter((item) =>
      matchesVehicleSearch(item, categoryQuery)
    )
  }, [categories, categoryQuery, categorySizeFilter, visibleSheetCategories.length])

  const hasExactCategoryMatch = useMemo(() => {
    if (!normalizedCategoryQuery) return false
    const needle = normalizedCategoryQuery.toLowerCase()
    return categories.some(
      (item) => normalizeVehicleName(item.name).toLowerCase() === needle
    )
  }, [categories, normalizedCategoryQuery])

  const canQuickCreate =
    visibleSheetCategories.length === 0 &&
    otherSizeMatches.length === 0 &&
    normalizedCategoryQuery.length >= 2 &&
    !hasExactCategoryMatch

  const quickCreateTiers = useMemo(() => {
    return VEHICLE_SIZE_CATEGORIES.map((size) => {
      const tier = resolveSizeTierPricing(categories, size)
      const allowsSimonize = defaultAllowsSimonize({
        sizeCategory: size,
        model: normalizedCategoryQuery,
        vehicleType: "",
      })
        ? tier.allowsSimonize
        : false
      return { size, tier, allowsSimonize }
    })
  }, [categories, normalizedCategoryQuery])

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

  function applyPricingFromSelection(
    nextCategory: NormalizedCategory,
    nextServiceType: WashServiceType,
    nextSimonize: boolean
  ) {
    const pricing = computeWashServicePricing({
      category: nextCategory,
      serviceType: nextServiceType,
      simonize: nextSimonize,
      simonizePricing,
    })
    setCategoryId(nextCategory.id)
    setServiceType(nextServiceType)
    setSimonize(pricing.appliedSimonize)
    setChargedAmount(pricing.chargedAmount)
    setOwnerExpectedCut(pricing.ownerExpectedCut)
    setCustomWorkerShare(null)
  }

  function closeSizesSheet() {
    setSheet(null)
    setCategoryQuery("")
    setCategorySizeFilter("ALL")
    setQuickCreateSize(null)
    setQuickCreateError(null)
  }

  async function handleQuickCreateCategory() {
    if (
      !quickCreateSize ||
      normalizedCategoryQuery.length < 2 ||
      quickCreatePending
    ) {
      return
    }
    setQuickCreatePending(true)
    setQuickCreateError(null)
    const result = await quickCreateVehicleCategory({
      name: normalizedCategoryQuery,
      sizeCategory: quickCreateSize,
    })
    setQuickCreatePending(false)

    if (!result.ok) {
      setQuickCreateError(result.error)
      toast.error(result.error)
      return
    }

    const created = normalizeCategory({ ...result.data, uses: 0 })
    setCreatedCategories((current) => [
      created,
      ...current.filter((item) => item.id !== created.id),
    ])
    applyCategory(created)
    closeSizesSheet()
    toast.success(`${created.name} added`, {
      description: `${VEHICLE_SIZE_LABELS[result.data.sizeCategory]} · ${formatRwf(
        serviceType === "CLEANING" ? created.cleaningPrice : created.basePrice
      )}`,
    })
  }

  function applyCategory(next: NormalizedCategory) {
    applyPricingFromSelection(next, serviceType, simonize)
  }

  function selectServiceType(nextServiceType: WashServiceType) {
    if (!category) return
    applyPricingFromSelection(category, nextServiceType, effectiveSimonize)
  }

  function toggleSimonize() {
    if (!category || !category.allowsSimonize) return
    applyPricingFromSelection(category, serviceType, !effectiveSimonize)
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
    setLookingUpPlate(false)
    const match = categories.find((item) => item.id === hit.categoryId)
    if (match) applyCategory(match)
  }
  applyVehicleRef.current = applyVehicle

  function openPricing() {
    setDraftCharged(String(chargedAmount))
    setDraftWorkerShare(String(effectiveWorkerTotal))
    setSheet("pricing")
  }

  const parsedDraftCharged = parseRwfInput(draftCharged)
  const parsedDraftWorkerShare = parseRwfInput(draftWorkerShare)
  const draftSplitInvalid = parsedDraftWorkerShare > parsedDraftCharged
  const draftOwnerCut = Math.max(0, parsedDraftCharged - parsedDraftWorkerShare)

  function applyPricing() {
    if (draftSplitInvalid) {
      setError("Worker share cannot be higher than the charged amount.")
      return
    }
    setError(null)
    setChargedAmount(parsedDraftCharged)
    setCustomWorkerShare(parsedDraftWorkerShare)
    setOwnerExpectedCut(parsedDraftCharged - parsedDraftWorkerShare)
    setSheet(null)
  }

  function resetPricingDraft() {
    if (!category) return
    const defaults = computeWashServicePricing({
      category,
      serviceType,
      simonize: effectiveSimonize,
      simonizePricing,
    })
    setDraftCharged(String(defaults.chargedAmount))
    setDraftWorkerShare(String(defaults.workerDefaultShare))
  }

  async function onSubmit() {
    if (!categoryId) {
      setError("Select a vehicle type.")
      return
    }
    if (workerShareInvalid) {
      setError("Worker share cannot be higher than the charged amount.")
      return
    }
    if (pending) return
    setPending(true)
    setError(null)
    setSuccess(null)

    const result = await createWashJob({
      plate,
      categoryId,
      serviceType,
      simonize: effectiveSimonize,
      chargedAmount,
      ownerExpectedCut: effectiveOwnerCut,
      settlementMode: defaultSettlementMode,
      paymentStatus,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      notes: customerNote.trim(),
      workerShares: selectedWorkerIds.map((workerId) => ({
        workerId,
        shareAmount:
          autoShares.find((share) => share.workerId === workerId)
            ?.shareAmount ?? 0,
      })),
    })

    if (!result.ok) {
      setPending(false)
      setError(result.error)
      toast.error(result.error)
      return
    }

    const plateLabel = formatPlate(result.data.plate)
    const paymentRecorded =
      paymentStatus === "CASH" ||
      paymentStatus === "MOMO" ||
      paymentStatus === "AIRTEL_MONEY"
    const followUp = paymentRecorded
      ? "Open Queue when the wash is done."
      : paymentStatus === "CREDIT"
        ? "Open Queue to track this credit wash."
        : "Open Queue to mark it done and record payment."
    setSuccess(`${plateLabel} is in the queue.`)
    toast.success(`${plateLabel} added to queue`, {
      description: followUp,
      action: {
        label: "Queue",
        onClick: () => router.push("/dashboard/queue"),
      },
    })
    setPlate("")
    setHits([])
    setVisitCount(null)
    setSelectedWorkerIds([])
    setPaymentStatus("UNPAID")
    setCustomerOpen(false)
    setCustomerName("")
    setCustomerPhone("")
    setCustomerNote("")
    setCategoryId("")
    setChargedAmount(0)
    setOwnerExpectedCut(0)
    setCustomWorkerShare(null)
    setDraftCharged("0")
    setDraftWorkerShare("0")
    setServiceType("WASH")
    setSimonize(false)
    setSheet(null)
    setCategoryQuery("")
    setCategorySizeFilter("ALL")
    setWorkerQuery("")
    window.scrollTo({ top: 0, behavior: "smooth" })
    router.refresh()
    router.prefetch("/dashboard/queue")
    setPending(false)
  }

  const startHint = lookingUpPlate
    ? "Looking up plate…"
    : !plateReady
      ? "Enter a plate number to continue"
      : !categoryId
        ? "Select a vehicle type to continue"
        : workerShareInvalid
          ? "Worker share cannot be higher than the charged amount"
          : selectedWorkerIds.length === 0
            ? "Select a worker to continue"
            : null

  const popularSheetCategories = visibleSheetCategories.filter(
    (item) => item.uses > 0
  )
  const hasPopularSheetCategories =
    categoryQuery.trim().length === 0 &&
    categorySizeFilter === "ALL" &&
    popularSheetCategories.length > 0
  const popularTopCategories = hasPopularSheetCategories
    ? popularSheetCategories.slice(0, 3)
    : []
  const otherSheetCategories = hasPopularSheetCategories
    ? visibleSheetCategories.filter(
      (item) => !popularTopCategories.some((pop) => pop.id === item.id)
    )
    : visibleSheetCategories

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
            Open Queue when you are ready to finish the wash.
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
            aria-busy={lookingUpPlate}
          />
          {lookingUpPlate ? (
            <p className="mt-2 text-sm text-muted-foreground">Looking up plate…</p>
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
              <p className="text-sm text-muted-foreground">Vehicle</p>
              <p className="text-sm text-muted-foreground">
                {categories.length} option{categories.length === 1 ? "" : "s"}
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Vehicle"
              className="grid grid-cols-2 gap-2"
            >
              {quickCategories.map((item) => {
                const selected = item.id === categoryId
                const itemPrice =
                  serviceType === "CLEANING"
                    ? item.cleaningPrice
                    : item.basePrice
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
                      {formatRwf(itemPrice)}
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

          {category ? (
            <section className="grid gap-2">
              <p className="text-sm text-muted-foreground">Service</p>
              <div
                role="radiogroup"
                aria-label="Service"
                className="grid grid-cols-2 gap-2"
              >
                {WASH_SERVICE_TYPES.map((type) => {
                  const selected = serviceType === type
                  const price =
                    type === "CLEANING"
                      ? category.cleaningPrice
                      : category.basePrice
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => selectServiceType(type)}
                      className={cn(
                        "flex min-h-16 flex-col items-start justify-center px-3 text-left",
                        selected
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-foreground dark:bg-secondary"
                      )}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="font-medium">
                          {WASH_SERVICE_LABELS[type]}
                        </span>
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
                        {formatRwf(price)}
                      </span>
                    </button>
                  )
                })}
              </div>

              {allowsSimonize ? (
                <div className="overflow-hidden bg-card dark:bg-secondary">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={effectiveSimonize}
                    onClick={toggleSimonize}
                    className="flex min-h-14 w-full items-center justify-between gap-3 px-3 text-left"
                  >
                    <span>
                      <span className="block font-medium">Add Simonize</span>
                      <span className="block text-sm text-muted-foreground">
                        + {formatRwf(simonizePricing.simonizePrice)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "relative h-8 w-14 shrink-0",
                        effectiveSimonize ? "bg-primary" : "bg-border"
                      )}
                      aria-hidden="true"
                    >
                      <span
                        className={cn(
                          "absolute top-1 left-1 size-6 transition-transform duration-150",
                          effectiveSimonize
                            ? "translate-x-6 bg-primary-foreground"
                            : "translate-x-0 bg-foreground"
                        )}
                      />
                    </span>
                  </button>
                  {effectiveSimonize ? (
                    <div className="grid gap-2 border-t border-border px-3 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <Label htmlFor="simonizeWorkerShare">
                          Worker share (RWF)
                        </Label>
                        <span className="text-sm text-muted-foreground">
                          Owner&apos;s cut: {formatRwf(effectiveOwnerCut)}
                        </span>
                      </div>
                      <Input
                        id="simonizeWorkerShare"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={String(effectiveWorkerTotal)}
                        onChange={(event) => {
                          const nextWorkerShare = parseRwfInput(
                            event.target.value
                          )
                          setCustomWorkerShare(nextWorkerShare)
                          setOwnerExpectedCut(
                            Math.max(0, chargedAmount - nextWorkerShare)
                          )
                        }}
                      />
                      {workerShareInvalid ? (
                        <p
                          className={cn("text-sm", statusTextClass("danger"))}
                          role="alert"
                        >
                          Worker share cannot be higher than the charged amount.
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}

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
                  const duplicate = duplicateWorkerNames.has(
                    worker.name.trim().toLowerCase()
                  )
                  const phone = worker.phone?.trim() ?? ""
                  const detail =
                    duplicate && phone
                      ? phone
                      : duplicate
                        ? worker.id.slice(-4)
                        : null
                  return (
                    <button
                      key={worker.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleWorker(worker.id)}
                      className={cn(
                        "inline-flex min-h-12 max-w-full items-center gap-2 px-3 text-sm font-medium",
                        selected
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-foreground dark:bg-secondary"
                      )}
                    >
                      {selected ? (
                        <Check className="size-4 shrink-0" aria-hidden="true" />
                      ) : null}
                      <span className="min-w-0 truncate">
                        {worker.name}
                        {detail ? (
                          <span
                            className={cn(
                              "ml-1 font-normal",
                              selected
                                ? "text-primary-foreground/80"
                                : "text-muted-foreground"
                            )}
                          >
                            ({detail})
                          </span>
                        ) : null}
                      </span>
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
              className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-left"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium">
                  {formatRwf(chargedAmount)} ·{" "}
                  {washServiceSummary({
                    serviceType,
                    simonize: effectiveSimonize,
                  })}
                </span>
                <span className="block text-xs text-muted-foreground">
                  Worker {formatRwf(effectiveWorkerTotal)} · Owner{" "}
                  {formatRwf(effectiveOwnerCut)} ·{" "}
                  {SETTLEMENT_LABELS[defaultSettlementMode]}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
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
            <button
              type="button"
              onClick={() => setCustomerOpen((open) => !open)}
              className="flex min-h-12 w-full items-center justify-between gap-3 border-t border-border px-3 text-left"
            >
              <span className="text-sm font-medium">
                Customer details
                {customerName || customerPhone || customerNote
                  ? " · added"
                  : " · optional"}
              </span>
              <ChevronRight
                className={cn(
                  "size-4 text-muted-foreground transition-transform",
                  customerOpen ? "rotate-90" : ""
                )}
                aria-hidden="true"
              />
            </button>
            {customerOpen ? (
              <div className="grid gap-3 border-t border-border px-3 py-3">
                <div className="grid gap-2">
                  <Label htmlFor="customerName">Name</Label>
                  <Input
                    id="customerName"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    placeholder="Who brought the car"
                    maxLength={80}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="customerPhone">Phone</Label>
                  <Input
                    id="customerPhone"
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    placeholder="07…"
                    inputMode="tel"
                    maxLength={30}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="customerNote">Note</Label>
                  <Input
                    id="customerNote"
                    value={customerNote}
                    onChange={(event) => setCustomerNote(event.target.value)}
                    placeholder="Useful for credit washes"
                    maxLength={200}
                  />
                </div>
              </div>
            ) : null}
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
            lookingUpPlate ||
            workerShareInvalid ||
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
        title="Vehicle"
        actionLabel="Done"
        onClose={closeSizesSheet}
      >
        <div className="grid gap-4">
          {categories.length > 6 ? (
            <Input
              value={categoryQuery}
              onChange={(event) => {
                setCategoryQuery(event.target.value)
                setQuickCreateError(null)
              }}
              placeholder={`Search ${categories.length} vehicles by make, model, or type...`}
              autoComplete="off"
              enterKeyHint="search"
              disabled={quickCreatePending}
            />
          ) : null}
          {hasCategorySizes ? (
            <div
              className="grid grid-cols-4 gap-1 bg-muted p-1"
              role="tablist"
              aria-label="Filter vehicles by size"
            >
              {(["ALL", ...VEHICLE_SIZE_CATEGORIES] as const).map((size) => {
                const active = categorySizeFilter === size
                const label =
                  size === "ALL" ? "All" : VEHICLE_SIZE_LABELS[size]
                return (
                  <button
                    key={size}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    disabled={quickCreatePending}
                    onClick={() => {
                      setCategorySizeFilter(size)
                      setQuickCreateSize(size === "ALL" ? null : size)
                      setQuickCreateError(null)
                    }}
                    className={cn(
                      "min-h-11 px-2 text-sm font-medium",
                      active
                        ? "bg-card text-foreground dark:bg-background"
                        : "text-muted-foreground"
                    )}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          ) : null}
          <SizeGroup
            label="Popular"
            items={popularTopCategories}
            categoryId={categoryId}
            serviceType={serviceType}
            onSelect={(item) => {
              applyCategory(item)
              closeSizesSheet()
            }}
          />
          <SizeGroup
            label={hasPopularSheetCategories ? "More vehicles" : "All vehicles"}
            items={otherSheetCategories}
            categoryId={categoryId}
            serviceType={serviceType}
            onSelect={(item) => {
              applyCategory(item)
              closeSizesSheet()
            }}
          />
          {otherSizeMatches.length > 0 && categorySizeFilter !== "ALL" ? (
            <div className="grid gap-3 bg-card p-3 dark:bg-secondary">
              <div className="grid gap-1">
                <p className="text-sm font-medium">
                  No {VEHICLE_SIZE_LABELS[categorySizeFilter]} vehicles match
                  &ldquo;{normalizedCategoryQuery}&rdquo;.
                </p>
                <p className="text-sm text-muted-foreground">
                  Found {otherSizeMatches.length} match
                  {otherSizeMatches.length === 1 ? "" : "es"} in other sizes.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 w-full"
                onClick={() => {
                  setCategorySizeFilter("ALL")
                  setQuickCreateSize(null)
                  setQuickCreateError(null)
                }}
              >
                Show all sizes
              </Button>
            </div>
          ) : canQuickCreate ? (
            <div className="grid gap-3">
              <div className="grid gap-1">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Not in list
                </p>
                <p className="text-base font-medium">
                  Add &ldquo;{normalizedCategoryQuery}&rdquo;
                </p>
                <p className="text-sm text-muted-foreground">
                  Pick a size to set its standard prices.
                </p>
              </div>
              <div
                role="radiogroup"
                aria-label="Vehicle size"
                className="overflow-hidden bg-card dark:bg-secondary"
              >
                {quickCreateTiers.map(
                  ({ size, tier, allowsSimonize: tierAllowsSimonize }, index) => {
                    const selected = quickCreateSize === size
                    return (
                      <button
                        key={size}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={quickCreatePending}
                        onClick={() => {
                          setQuickCreateSize(size)
                          setQuickCreateError(null)
                        }}
                        className={cn(
                          "flex min-h-14 w-full items-center justify-between gap-3 px-3 text-left",
                          index > 0 ? "border-t border-border" : ""
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block font-medium">
                            {VEHICLE_SIZE_LABELS[size]}
                          </span>
                          <span className="block text-sm text-muted-foreground tabular-nums">
                            Wash {formatAmount(tier.basePrice)} · Clean{" "}
                            {formatAmount(tier.cleaningPrice)} RWF
                            {tierAllowsSimonize ? "" : " · No Simonize"}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center",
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
                  }
                )}
              </div>
              {quickCreateError ? (
                <p className="text-sm" role="alert">
                  {quickCreateError}
                </p>
              ) : null}
              <Button
                type="button"
                className="min-h-12 w-full text-base"
                disabled={!quickCreateSize || quickCreatePending}
                onClick={handleQuickCreateCategory}
              >
                {quickCreatePending
                  ? "Adding..."
                  : quickCreateSize
                    ? `Add "${normalizedCategoryQuery}"`
                    : "Select a size"}
              </Button>
            </div>
          ) : visibleSheetCategories.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No vehicles match that search.
            </p>
          ) : null}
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
            disabled={draftSplitInvalid}
            onClick={applyPricing}
          >
            Apply
          </Button>
        }
      >
        <div className="grid gap-4">
          <div className="bg-muted px-3 py-3">
            <p className="text-sm font-medium">
              {SETTLEMENT_LABELS[defaultSettlementMode]}
            </p>
            <p className="text-xs text-muted-foreground">
              Set in Company settings for all washes
            </p>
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
            <div className="grid gap-2">
              <Label htmlFor="workerShare">Worker share (RWF)</Label>
              <Input
                id="workerShare"
                inputMode="numeric"
                value={draftWorkerShare}
                onChange={(event) => setDraftWorkerShare(event.target.value)}
              />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Owner&apos;s cut: {formatRwf(draftOwnerCut)}
          </p>
          {draftSplitInvalid ? (
            <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
              Worker share cannot be higher than the charged amount.
            </p>
          ) : null}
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
                  if (option.value === "CREDIT") {
                    setCustomerOpen(true)
                  }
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
  serviceType,
  onSelect,
}: {
  label: string
  items: NormalizedCategory[]
  categoryId: string
  serviceType: WashServiceType
  onSelect: (category: NormalizedCategory) => void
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
          const activePrice =
            serviceType === "CLEANING" ? item.cleaningPrice : item.basePrice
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
              <span className="min-w-0">
                <span className="block font-medium">{item.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {formatRwf(activePrice)}
                  {!item.allowsSimonize ? " · No Simonize" : ""}
                </span>
              </span>
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center",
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

  const duplicateNames = new Set<string>()
  const nameCounts = new Map<string, number>()
  for (const worker of workers) {
    const key = worker.name.trim().toLowerCase()
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1)
  }
  for (const [name, count] of nameCounts) {
    if (count > 1) duplicateNames.add(name)
  }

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
          const duplicate = duplicateNames.has(worker.name.trim().toLowerCase())
          const phone = worker.phone?.trim() ?? ""
          const detail =
            duplicate && phone
              ? phone
              : duplicate
                ? `#${worker.id.slice(-4)}`
                : null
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
              <span className="min-w-0">
                <span className="block truncate font-medium">{worker.name}</span>
                {detail ? (
                  <span className="block truncate text-xs text-muted-foreground">
                    {detail}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 items-center gap-3">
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
