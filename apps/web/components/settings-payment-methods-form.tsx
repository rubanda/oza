"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { updatePaymentMethods } from "@/actions/settings"
import { CONFIGURABLE_PAYMENT_METHODS, PAYMENT_LABELS } from "@/lib/constants"
import type { ConfigurablePaymentMethod } from "@/lib/payment-methods"

export function SettingsPaymentMethodsForm({
  enabledMethods,
  isOwner,
}: {
  enabledMethods: ConfigurablePaymentMethod[]
  isOwner: boolean
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [methods, setMethods] = useState(enabledMethods)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function toggle(method: ConfigurablePaymentMethod) {
    setMethods((current) =>
      current.includes(method)
        ? current.filter((item) => item !== method)
        : [...current, method]
    )
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        if (!isOwner) return
        if (methods.length === 0) {
          setMessage("Keep at least one payment method enabled.")
          return
        }
        setPending(true)
        const result = await updatePaymentMethods({ methods })
        setPending(false)
        setMessage(result.ok ? "Payment methods saved." : result.error)
        if (result.ok) {
          startTransition(() => {
            router.refresh()
          })
        }
      }}
    >
      <p className="text-sm text-muted-foreground">
        Unpaid stays available so a wash can still be logged before payment.
        Existing washes keep the method already recorded.
      </p>
      <div className="overflow-hidden bg-card dark:bg-secondary">
        {CONFIGURABLE_PAYMENT_METHODS.map((method, index) => {
          const checked = methods.includes(method)
          return (
            <label
              key={method}
              className={`flex min-h-14 items-center justify-between gap-3 px-3 text-sm ${
                index > 0 ? "border-t border-border" : ""
              }`}
            >
              <span className="font-medium">{PAYMENT_LABELS[method]}</span>
              <input
                type="checkbox"
                checked={checked}
                disabled={!isOwner}
                onChange={() => toggle(method)}
              />
            </label>
          )
        })}
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
      {isOwner ? (
        <Button type="submit" className="min-h-12" disabled={pending}>
          {pending ? "Saving..." : "Save payment methods"}
        </Button>
      ) : null}
    </form>
  )
}
