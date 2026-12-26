"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { deleteCategory, saveCategory } from "@/actions/settings"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Input, Label } from "@/components/ui/field"
import {
  categoryPricingError,
  parseCategoryPricing,
} from "@/lib/category-pricing"
import { formatRwf } from "@/lib/money"

type Category = {
  id: string
  name: string
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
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
  isOwner,
}: {
  category?: Category
  isOwner: boolean
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)
  const [name, setName] = useState(category?.name ?? "")
  const [basePrice, setBasePrice] = useState(
    category ? String(category.basePrice) : ""
  )
  const [ownerCutAmount, setOwnerCutAmount] = useState(
    category ? String(category.ownerCutAmount) : ""
  )
  const [workerDefaultShare, setWorkerDefaultShare] = useState(
    category ? String(category.workerDefaultShare) : ""
  )
  const [pending, setPending] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const isNew = !category

  const pricingError = useMemo(() => {
    if (!basePrice && !ownerCutAmount && !workerDefaultShare) return null
    return categoryPricingError({
      basePrice,
      ownerCutAmount,
      workerDefaultShare,
    })
  }, [basePrice, ownerCutAmount, workerDefaultShare])

  const parsedPricing = parseCategoryPricing({
    basePrice,
    ownerCutAmount,
    workerDefaultShare,
  })

  return (
    <>
      <form
        className="grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault()
          if (!isOwner) return
          const pricing = parseCategoryPricing({
            basePrice,
            ownerCutAmount,
            workerDefaultShare,
          })
          if (!pricing.ok) {
            setMessage(pricing.error)
            return
          }
          setPending(true)
          const result = await saveCategory({
            id: category?.id,
            name,
            ...pricing.data,
          })
          setPending(false)
          if (!result.ok) {
            setMessage(result.error)
            return
          }
          if (isNew) {
            router.push("/dashboard/settings/categories")
            startTransition(() => {
              router.refresh()
            })
            return
          }
          setMessage("Category saved.")
          startTransition(() => {
            router.refresh()
          })
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            value={name}
            required
            disabled={!isOwner}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <MoneyField
          id="basePrice"
          label="Base price"
          value={basePrice}
          disabled={!isOwner}
          onChange={setBasePrice}
        />
        <MoneyField
          id="ownerCutAmount"
          label="Owner cut"
          value={ownerCutAmount}
          disabled={!isOwner}
          onChange={setOwnerCutAmount}
        />
        <MoneyField
          id="workerDefaultShare"
          label="Worker share"
          value={workerDefaultShare}
          disabled={!isOwner}
          onChange={setWorkerDefaultShare}
        />
        {parsedPricing.ok ? (
          <p className="text-sm text-muted-foreground">
            {formatRwf(parsedPricing.data.ownerCutAmount)} owner cut +{" "}
            {formatRwf(parsedPricing.data.workerDefaultShare)} worker share ={" "}
            {formatRwf(parsedPricing.data.basePrice)}
          </p>
        ) : null}
        {pricingError ? (
          <p className="text-sm" role="alert">
            {pricingError}
          </p>
        ) : null}
        {message ? <p className="text-sm">{message}</p> : null}
        {isOwner ? (
          <div className="flex gap-2">
            <Button
              type="submit"
              className="min-h-12 flex-1"
              disabled={pending || Boolean(pricingError) || !parsedPricing.ok}
            >
              {pending ? "Saving..." : isNew ? "Add category" : "Save"}
            </Button>
            {category ? (
              <Button
                type="button"
                variant="secondary"
                className="min-h-12"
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
              return
            }
            router.push("/dashboard/settings/categories")
            startTransition(() => {
              router.refresh()
            })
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
