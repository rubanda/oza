"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { deleteCategory, saveCategory } from "@/actions/settings"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Input, Label } from "@/components/ui/field"
import {
  categoryPricingError,
  cleaningPricingError,
  parseFullCategoryPricing,
} from "@/lib/category-pricing"
import { formatAmount, formatRwf } from "@/lib/money"
import {
  VEHICLE_SIZE_LABELS,
  findSimilarVehicles,
  type VehicleSizeCategory,
} from "@/lib/vehicle-catalog"
import { statusTextClass } from "@/lib/status"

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
  cleaningPrice: number
  cleaningOwnerCut: number
  cleaningWorkerShare: number
  allowsSimonize: boolean
}

function MoneyField({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string
  label: string
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label} (RWF)</Label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          required
          disabled={disabled}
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

export function SettingsCategoryForm({
  category,
  existingCategories = [],
  isOwner,
}: {
  category?: Category
  existingCategories?: Category[]
  isOwner: boolean
}) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [name, setName] = useState(category?.name ?? "")
  const [copiedSizeCategory, setCopiedSizeCategory] =
    useState<VehicleSizeCategory | null>(null)
  const [basePrice, setBasePrice] = useState(
    category ? String(category.basePrice) : ""
  )
  const [ownerCutAmount, setOwnerCutAmount] = useState(
    category ? String(category.ownerCutAmount) : ""
  )
  const [workerDefaultShare, setWorkerDefaultShare] = useState(
    category ? String(category.workerDefaultShare) : ""
  )
  const [cleaningPrice, setCleaningPrice] = useState(
    category ? String(category.cleaningPrice) : ""
  )
  const [cleaningOwnerCut, setCleaningOwnerCut] = useState(
    category ? String(category.cleaningOwnerCut) : ""
  )
  const [cleaningWorkerShare, setCleaningWorkerShare] = useState(
    category ? String(category.cleaningWorkerShare) : ""
  )
  const [allowsSimonize, setAllowsSimonize] = useState(
    category ? category.allowsSimonize : true
  )
  const [pending, setPending] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const isNew = !category

  const similarVehicles = useMemo(() => {
    if (!isNew || existingCategories.length === 0) return []
    return findSimilarVehicles(existingCategories, name, 4)
  }, [isNew, existingCategories, name])

  function applySimilarPricing(item: Category) {
    setBasePrice(String(item.basePrice))
    setOwnerCutAmount(String(item.ownerCutAmount))
    setWorkerDefaultShare(String(item.workerDefaultShare))
    setCleaningPrice(String(item.cleaningPrice))
    setCleaningOwnerCut(String(item.cleaningOwnerCut))
    setCleaningWorkerShare(String(item.cleaningWorkerShare))
    setAllowsSimonize(item.allowsSimonize)
    setCopiedSizeCategory(item.sizeCategory ?? null)
    setMessage(null)
  }

  const washPricingError = useMemo(() => {
    if (!basePrice && !ownerCutAmount && !workerDefaultShare) return null
    return categoryPricingError({
      basePrice,
      ownerCutAmount,
      workerDefaultShare,
    })
  }, [basePrice, ownerCutAmount, workerDefaultShare])

  const cleanPricingError = useMemo(() => {
    if (!cleaningPrice && !cleaningOwnerCut && !cleaningWorkerShare) return null
    return cleaningPricingError({
      cleaningPrice,
      cleaningOwnerCut,
      cleaningWorkerShare,
    })
  }, [cleaningPrice, cleaningOwnerCut, cleaningWorkerShare])

  const parsedPricing = parseFullCategoryPricing({
    basePrice,
    ownerCutAmount,
    workerDefaultShare,
    cleaningPrice,
    cleaningOwnerCut,
    cleaningWorkerShare,
  })

  return (
    <>
      <form
        className="grid gap-6"
        onSubmit={async (event) => {
          event.preventDefault()
          if (!isOwner) return
          const pricing = parseFullCategoryPricing({
            basePrice,
            ownerCutAmount,
            workerDefaultShare,
            cleaningPrice,
            cleaningOwnerCut,
            cleaningWorkerShare,
          })
          if (!pricing.ok) {
            setMessage(pricing.error)
            return
          }
          setPending(true)
          const result = await saveCategory(
            isNew
              ? {
                name,
                ...(copiedSizeCategory
                  ? { sizeCategory: copiedSizeCategory }
                  : {}),
                ...pricing.data,
                allowsSimonize,
              }
              : {
                id: category.id,
                name,
                ...pricing.data,
                allowsSimonize,
              }
          )
          setPending(false)
          if (!result.ok) {
            setMessage(result.error)
            toast.error(result.error)
            return
          }
          if (isNew) {
            toast.success(`${name.trim()} category created`)
            router.push("/dashboard/settings/categories")
            return
          }
          setMessage(null)
          toast.success(`${name.trim()} category updated`)
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            value={name}
            placeholder="Make and model, e.g. Toyota Fortuner"
            required
            disabled={!isOwner}
            onChange={(event) => setName(event.target.value)}
          />
          {similarVehicles.length > 0 ? (
            <div className="mt-1 flex flex-col gap-px bg-background">
              <div className="bg-muted px-3 py-2">
                <p className="text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase">
                  Similar vehicles
                </p>
                <p className="text-xs text-muted-foreground">
                  Use a similar vehicle&apos;s prices as a starting point.
                </p>
              </div>
              {similarVehicles.map((item) => (
                <div
                  key={item.id}
                  className="flex min-h-14 items-center justify-between gap-3 bg-card px-3 py-2 dark:bg-secondary"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {item.sizeCategory
                        ? `${VEHICLE_SIZE_LABELS[item.sizeCategory]} · `
                        : ""}
                      Clean {formatAmount(item.cleaningPrice)} · Wash{" "}
                      {formatAmount(item.basePrice)}
                      {item.allowsSimonize ? "" : " · No Simonize"}
                    </p>
                  </div>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => applySimilarPricing(item)}
                      className="min-h-10 shrink-0 border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
                    >
                      Use prices
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <section className="grid gap-3">
          <h2 className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Wash pricing
          </h2>
          <MoneyField
            id="basePrice"
            label="Wash price"
            value={basePrice}
            disabled={!isOwner}
            onChange={setBasePrice}
          />
          <MoneyField
            id="ownerCutAmount"
            label="Wash owner cut"
            value={ownerCutAmount}
            disabled={!isOwner}
            onChange={setOwnerCutAmount}
          />
          <MoneyField
            id="workerDefaultShare"
            label="Wash worker share"
            value={workerDefaultShare}
            disabled={!isOwner}
            onChange={setWorkerDefaultShare}
          />
          {!washPricingError &&
            basePrice &&
            ownerCutAmount &&
            workerDefaultShare ? (
            <p className="text-sm text-muted-foreground">
              {formatRwf(Number(ownerCutAmount))} owner cut +{" "}
              {formatRwf(Number(workerDefaultShare))} worker share ={" "}
              {formatRwf(Number(basePrice))}
            </p>
          ) : null}
          {washPricingError ? (
            <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
              {washPricingError}
            </p>
          ) : null}
        </section>

        <section className="grid gap-3">
          <h2 className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Cleaning pricing
          </h2>
          <MoneyField
            id="cleaningPrice"
            label="Cleaning price"
            value={cleaningPrice}
            disabled={!isOwner}
            onChange={setCleaningPrice}
          />
          <MoneyField
            id="cleaningOwnerCut"
            label="Cleaning owner cut"
            value={cleaningOwnerCut}
            disabled={!isOwner}
            onChange={setCleaningOwnerCut}
          />
          <MoneyField
            id="cleaningWorkerShare"
            label="Cleaning worker share"
            value={cleaningWorkerShare}
            disabled={!isOwner}
            onChange={setCleaningWorkerShare}
          />
          {!cleanPricingError &&
            cleaningPrice &&
            cleaningOwnerCut &&
            cleaningWorkerShare ? (
            <p className="text-sm text-muted-foreground">
              {formatRwf(Number(cleaningOwnerCut))} owner cut +{" "}
              {formatRwf(Number(cleaningWorkerShare))} worker share ={" "}
              {formatRwf(Number(cleaningPrice))}
            </p>
          ) : null}
          {cleanPricingError ? (
            <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
              {cleanPricingError}
            </p>
          ) : null}
        </section>

        <section className="grid gap-2">
          <h2 className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Add-ons
          </h2>
          <label className="flex min-h-14 items-center justify-between gap-3 bg-card px-3 py-2 text-sm dark:bg-secondary">
            <span>
              <span className="block font-medium">Allow Simonize</span>
              <span className="block text-xs text-muted-foreground">
                Turn off for trucks and large vehicles.
              </span>
            </span>
            <input
              id="allowsSimonize"
              type="checkbox"
              checked={allowsSimonize}
              disabled={!isOwner}
              onChange={(event) => setAllowsSimonize(event.target.checked)}
            />
          </label>
        </section>

        {message ? (
          <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
            {message}
          </p>
        ) : null}
        {isOwner ? (
          <div className="flex gap-2">
            <Button
              type="submit"
              className="min-h-12 flex-1"
              disabled={
                pending ||
                Boolean(washPricingError) ||
                Boolean(cleanPricingError) ||
                !parsedPricing.ok
              }
            >
              {pending ? "Saving..." : isNew ? "Add category" : "Save"}
            </Button>
            {category ? (
              <Button
                type="button"
                variant="secondary"
                className={cn("min-h-12", statusTextClass("danger"))}
                disabled={pending}
                onClick={() => setConfirmRemove(true)}
              >
                Remove
              </Button>
            ) : null}
          </div>
        ) : null}
      </form>
      {category ? (
        <ConfirmDialog
          open={confirmRemove}
          title="Remove this category?"
          description={`${category.name} · ${formatRwf(category.basePrice)}`}
          confirmLabel="Remove"
          pending={pending}
          pendingLabel="Removing..."
          onCancel={() => {
            if (!pending) setConfirmRemove(false)
          }}
          onConfirm={async () => {
            setPending(true)
            const result = await deleteCategory(category.id)
            setPending(false)
            if (!result.ok) {
              setConfirmRemove(false)
              setMessage(result.error)
              toast.error(result.error)
              return
            }
            toast.success(`${category.name} category removed`)
            router.push("/dashboard/settings/categories")
          }}
        >
          <p className="text-sm text-muted-foreground">
            Existing washes keep their saved prices. This category will no
            longer appear when logging a new wash.
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  )
}
