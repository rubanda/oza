"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { updateSimonizePricing } from "@/actions/settings"
import { Input, Label } from "@/components/ui/field"
import {
  parseSimonizePricing,
  simonizePricingError,
  type SimonizePricing,
} from "@/lib/category-pricing"
import { formatRwf } from "@/lib/money"
import { statusTextClass } from "@/lib/status"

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

export function SettingsSimonizeForm({
  pricing,
  isOwner,
}: {
  pricing: SimonizePricing
  isOwner: boolean
}) {
  const [simonizePrice, setSimonizePrice] = useState(
    String(pricing.simonizePrice)
  )
  const [simonizeOwnerCut, setSimonizeOwnerCut] = useState(
    String(pricing.simonizeOwnerCut)
  )
  const [simonizeWorkerShare, setSimonizeWorkerShare] = useState(
    String(pricing.simonizeWorkerShare)
  )
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const pricingError = useMemo(() => {
    if (!simonizePrice && !simonizeOwnerCut && !simonizeWorkerShare) return null
    return simonizePricingError({
      simonizePrice,
      simonizeOwnerCut,
      simonizeWorkerShare,
    })
  }, [simonizePrice, simonizeOwnerCut, simonizeWorkerShare])

  const parsed = parseSimonizePricing({
    simonizePrice,
    simonizeOwnerCut,
    simonizeWorkerShare,
  })

  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault()
        if (!isOwner) return
        const next = parseSimonizePricing({
          simonizePrice,
          simonizeOwnerCut,
          simonizeWorkerShare,
        })
        if (!next.ok) {
          setMessage(next.error)
          return
        }
        setPending(true)
        const result = await updateSimonizePricing(next.data)
        setPending(false)
        if (!result.ok) {
          setMessage(result.error)
          toast.error(result.error)
          return
        }
        setMessage(null)
        toast.success("Simonize pricing saved")
      }}
    >
      <MoneyField
        id="simonizePrice"
        label="Simonize price"
        value={simonizePrice}
        disabled={!isOwner}
        onChange={setSimonizePrice}
      />
      <MoneyField
        id="simonizeOwnerCut"
        label="Owner cut"
        value={simonizeOwnerCut}
        disabled={!isOwner}
        onChange={setSimonizeOwnerCut}
      />
      <MoneyField
        id="simonizeWorkerShare"
        label="Worker share"
        value={simonizeWorkerShare}
        disabled={!isOwner}
        onChange={setSimonizeWorkerShare}
      />
      {parsed.ok ? (
        <p className="text-sm text-muted-foreground">
          {formatRwf(parsed.data.simonizeOwnerCut)} owner cut +{" "}
          {formatRwf(parsed.data.simonizeWorkerShare)} worker share ={" "}
          {formatRwf(parsed.data.simonizePrice)}
        </p>
      ) : null}
      {pricingError ? (
        <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
          {pricingError}
        </p>
      ) : null}
      {message ? (
        <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
          {message}
        </p>
      ) : null}
      {isOwner ? (
        <Button
          type="submit"
          className="min-h-12"
          disabled={pending || Boolean(pricingError) || !parsed.ok}
        >
          {pending ? "Saving..." : "Save Simonize pricing"}
        </Button>
      ) : null}
    </form>
  )
}
