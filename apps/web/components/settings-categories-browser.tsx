"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { bulkUpdateCategoryPricingBySize } from "@/actions/settings"
import { BottomSheet } from "@/components/bottom-sheet"
import { Input, Label } from "@/components/ui/field"
import {
  categoryPricingError,
  cleaningPricingError,
  parseFullCategoryPricing,
} from "@/lib/category-pricing"
import { formatAmount, formatRwf } from "@/lib/money"
import {
  DEFAULT_SIZE_PRICING,
  VEHICLE_SIZE_CATEGORIES,
  VEHICLE_SIZE_LABELS,
  matchesVehicleSearch,
  resolveSizeTierPricing,
  type VehicleSizeCategory,
} from "@/lib/vehicle-catalog"

export type CategoryBrowserItem = {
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
}

type SizeFilter = "ALL" | VehicleSizeCategory | "OTHER"

function BulkMoneyField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label} (RWF)</Label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          className="pr-14"
          onChange={(event) => onChange(event.target.value)}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
          RWF
        </span>
      </div>
    </div>
  )
}

export function SettingsCategoriesBrowser({
  categories,
  isOwner,
}: {
  categories: CategoryBrowserItem[]
  isOwner: boolean
}) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>("ALL")
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkSize, setBulkSize] = useState<VehicleSizeCategory>("SMALL")
  const [bulkBasePrice, setBulkBasePrice] = useState(
    String(DEFAULT_SIZE_PRICING.SMALL.basePrice)
  )
  const [bulkOwnerCut, setBulkOwnerCut] = useState(
    String(DEFAULT_SIZE_PRICING.SMALL.ownerCutAmount)
  )
  const [bulkWorkerShare, setBulkWorkerShare] = useState(
    String(DEFAULT_SIZE_PRICING.SMALL.workerDefaultShare)
  )
  const [bulkCleaningPrice, setBulkCleaningPrice] = useState(
    String(DEFAULT_SIZE_PRICING.SMALL.cleaningPrice)
  )
  const [bulkCleaningOwnerCut, setBulkCleaningOwnerCut] = useState(
    String(DEFAULT_SIZE_PRICING.SMALL.cleaningOwnerCut)
  )
  const [bulkCleaningWorkerShare, setBulkCleaningWorkerShare] = useState(
    String(DEFAULT_SIZE_PRICING.SMALL.cleaningWorkerShare)
  )
  const [bulkError, setBulkError] = useState<string | null>(null)
  const [bulkPending, setBulkPending] = useState(false)

  const counts = useMemo(() => {
    let small = 0
    let middle = 0
    let big = 0
    let other = 0
    for (const item of categories) {
      if (item.sizeCategory === "SMALL") small += 1
      else if (item.sizeCategory === "MIDDLE") middle += 1
      else if (item.sizeCategory === "BIG") big += 1
      else other += 1
    }
    return {
      ALL: categories.length,
      SMALL: small,
      MIDDLE: middle,
      BIG: big,
      OTHER: other,
    }
  }, [categories])

  const filtered = useMemo(() => {
    return categories.filter((item) => {
      if (sizeFilter === "OTHER" && item.sizeCategory !== null) return false
      if (
        sizeFilter !== "ALL" &&
        sizeFilter !== "OTHER" &&
        item.sizeCategory !== sizeFilter
      ) {
        return false
      }
      return matchesVehicleSearch(item, query)
    })
  }, [categories, query, sizeFilter])

  function loadBulkDefaults(nextSize: VehicleSizeCategory) {
    const defaults = resolveSizeTierPricing(categories, nextSize)
    setBulkSize(nextSize)
    setBulkBasePrice(String(defaults.basePrice))
    setBulkOwnerCut(String(defaults.ownerCutAmount))
    setBulkWorkerShare(String(defaults.workerDefaultShare))
    setBulkCleaningPrice(String(defaults.cleaningPrice))
    setBulkCleaningOwnerCut(String(defaults.cleaningOwnerCut))
    setBulkCleaningWorkerShare(String(defaults.cleaningWorkerShare))
    setBulkError(null)
  }

  function openBulkSheet() {
    const initialSize =
      sizeFilter === "SMALL" || sizeFilter === "MIDDLE" || sizeFilter === "BIG"
        ? sizeFilter
        : "SMALL"
    loadBulkDefaults(initialSize)
    setBulkOpen(true)
  }

  const bulkWashError = useMemo(
    () =>
      categoryPricingError({
        basePrice: bulkBasePrice,
        ownerCutAmount: bulkOwnerCut,
        workerDefaultShare: bulkWorkerShare,
      }),
    [bulkBasePrice, bulkOwnerCut, bulkWorkerShare]
  )

  const bulkCleanError = useMemo(
    () =>
      cleaningPricingError({
        cleaningPrice: bulkCleaningPrice,
        cleaningOwnerCut: bulkCleaningOwnerCut,
        cleaningWorkerShare: bulkCleaningWorkerShare,
      }),
    [bulkCleaningPrice, bulkCleaningOwnerCut, bulkCleaningWorkerShare]
  )

  const bulkParsed = parseFullCategoryPricing({
    basePrice: bulkBasePrice,
    ownerCutAmount: bulkOwnerCut,
    workerDefaultShare: bulkWorkerShare,
    cleaningPrice: bulkCleaningPrice,
    cleaningOwnerCut: bulkCleaningOwnerCut,
    cleaningWorkerShare: bulkCleaningWorkerShare,
  })

  async function onSubmitBulk() {
    if (!bulkParsed.ok) {
      setBulkError(bulkParsed.error)
      return
    }
    setBulkPending(true)
    setBulkError(null)
    const result = await bulkUpdateCategoryPricingBySize({
      sizeCategory: bulkSize,
      ...bulkParsed.data,
    })
    setBulkPending(false)
    if (!result.ok) {
      setBulkError(result.error)
      toast.error(result.error)
      return
    }
    const label = VEHICLE_SIZE_LABELS[bulkSize]
    toast.success(
      `Updated ${result.data.updatedCount} ${label} vehicle${result.data.updatedCount === 1 ? "" : "s"}`
    )
    setBulkOpen(false)
    router.refresh()
  }

  const filterOptions: { value: SizeFilter; label: string; count: number }[] = [
    { value: "ALL", label: "All", count: counts.ALL },
    { value: "SMALL", label: VEHICLE_SIZE_LABELS.SMALL, count: counts.SMALL },
    {
      value: "MIDDLE",
      label: VEHICLE_SIZE_LABELS.MIDDLE,
      count: counts.MIDDLE,
    },
    { value: "BIG", label: VEHICLE_SIZE_LABELS.BIG, count: counts.BIG },
    ...(counts.OTHER > 0
      ? [{ value: "OTHER" as const, label: "Other", count: counts.OTHER }]
      : []),
  ]

  return (
    <div className="flex flex-col gap-3">
      {isOwner ? (
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/dashboard/settings/categories/new"
            className="inline-flex min-h-12 items-center justify-center bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            Add category
          </Link>
          <button
            type="button"
            onClick={openBulkSheet}
            className="inline-flex min-h-12 items-center justify-center bg-card px-3 text-sm font-medium text-foreground dark:bg-secondary"
          >
            Update prices by size
          </button>
        </div>
      ) : null}

      <div className="grid gap-2">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search make, model, body, or type..."
          aria-label="Search vehicles"
          autoComplete="off"
          enterKeyHint="search"
        />
        <div
          className="flex flex-wrap gap-1 bg-muted p-1"
          role="tablist"
          aria-label="Filter vehicles by size"
        >
          {filterOptions.map((option) => {
            const active = sizeFilter === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSizeFilter(option.value)}
                className={cn(
                  "min-h-11 flex-1 px-2 text-sm font-medium whitespace-nowrap",
                  active
                    ? "bg-card text-foreground dark:bg-background"
                    : "text-muted-foreground"
                )}
              >
                {option.label} ({option.count})
              </button>
            )
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="bg-card px-3 py-4 text-sm text-muted-foreground dark:bg-secondary">
          {categories.length === 0
            ? "No categories yet."
            : "No vehicles match your search."}
        </p>
      ) : (
        <div className="flex flex-col gap-px bg-background">
          {filtered.map((category) => (
            <Link
              key={category.id}
              href={`/dashboard/settings/categories/${category.id}`}
              className="flex min-h-14 items-center justify-between gap-3 bg-card px-3 dark:bg-secondary"
            >
              <span className="min-w-0 font-medium">{category.name}</span>
              <span className="flex shrink-0 items-center gap-2 text-right text-sm text-muted-foreground">
                <span className="tabular-nums">
                  Clean {formatAmount(category.cleaningPrice)} · Wash{" "}
                  {formatAmount(category.basePrice)}
                  {category.allowsSimonize ? "" : " · No Simonize"}
                </span>
                <span aria-hidden="true">›</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      <BottomSheet
        open={bulkOpen}
        title="Update prices by size"
        subtitle={`Applies to all active ${VEHICLE_SIZE_LABELS[bulkSize]} vehicles (${counts[bulkSize]}).`}
        actionLabel="Cancel"
        onClose={() => {
          if (!bulkPending) setBulkOpen(false)
        }}
        footer={
          <Button
            type="button"
            className="min-h-12 w-full text-base"
            disabled={
              bulkPending ||
              Boolean(bulkWashError) ||
              Boolean(bulkCleanError) ||
              !bulkParsed.ok ||
              counts[bulkSize] === 0
            }
            onClick={onSubmitBulk}
          >
            {bulkPending
              ? "Updating..."
              : `Update ${counts[bulkSize]} ${VEHICLE_SIZE_LABELS[bulkSize]} vehicle${counts[bulkSize] === 1 ? "" : "s"}`}
          </Button>
        }
      >
        <div className="grid gap-5">
          <div className="grid grid-cols-3 gap-1 bg-muted p-1">
            {VEHICLE_SIZE_CATEGORIES.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => loadBulkDefaults(size)}
                className={cn(
                  "min-h-11 px-2 text-sm font-medium",
                  bulkSize === size
                    ? "bg-card text-foreground dark:bg-background"
                    : "text-muted-foreground"
                )}
              >
                {VEHICLE_SIZE_LABELS[size]} ({counts[size]})
              </button>
            ))}
          </div>

          <section className="grid gap-3">
            <h3 className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
              Wash pricing
            </h3>
            <BulkMoneyField
              id="bulkBasePrice"
              label="Wash price"
              value={bulkBasePrice}
              onChange={setBulkBasePrice}
            />
            <BulkMoneyField
              id="bulkOwnerCut"
              label="Wash owner cut"
              value={bulkOwnerCut}
              onChange={setBulkOwnerCut}
            />
            <BulkMoneyField
              id="bulkWorkerShare"
              label="Wash worker share"
              value={bulkWorkerShare}
              onChange={setBulkWorkerShare}
            />
            {!bulkWashError && bulkBasePrice ? (
              <p className="text-xs text-muted-foreground">
                {formatRwf(Number(bulkOwnerCut))} owner +{" "}
                {formatRwf(Number(bulkWorkerShare))} worker ={" "}
                {formatRwf(Number(bulkBasePrice))}
              </p>
            ) : null}
            {bulkWashError ? (
              <p className="text-sm" role="alert">
                {bulkWashError}
              </p>
            ) : null}
          </section>

          <section className="grid gap-3">
            <h3 className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
              Cleaning pricing
            </h3>
            <BulkMoneyField
              id="bulkCleaningPrice"
              label="Cleaning price"
              value={bulkCleaningPrice}
              onChange={setBulkCleaningPrice}
            />
            <BulkMoneyField
              id="bulkCleaningOwnerCut"
              label="Cleaning owner cut"
              value={bulkCleaningOwnerCut}
              onChange={setBulkCleaningOwnerCut}
            />
            <BulkMoneyField
              id="bulkCleaningWorkerShare"
              label="Cleaning worker share"
              value={bulkCleaningWorkerShare}
              onChange={setBulkCleaningWorkerShare}
            />
            {!bulkCleanError && bulkCleaningPrice ? (
              <p className="text-xs text-muted-foreground">
                {formatRwf(Number(bulkCleaningOwnerCut))} owner +{" "}
                {formatRwf(Number(bulkCleaningWorkerShare))} worker ={" "}
                {formatRwf(Number(bulkCleaningPrice))}
              </p>
            ) : null}
            {bulkCleanError ? (
              <p className="text-sm" role="alert">
                {bulkCleanError}
              </p>
            ) : null}
          </section>

          <p className="text-xs text-muted-foreground">
            Simonize eligibility on each vehicle stays unchanged (for example,
            trucks and buses stay off).
          </p>

          {bulkError ? <p className="text-sm">{bulkError}</p> : null}
        </div>
      </BottomSheet>
    </div>
  )
}
