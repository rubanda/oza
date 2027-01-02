"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { updateCarWash } from "@/actions/settings"
import { Input, Label, Select } from "@/components/ui/field"
import {
  CREDIT_WASH_POLICIES,
  CREDIT_WASH_POLICY_DESCRIPTIONS,
  CREDIT_WASH_POLICY_LABELS,
  SETTLEMENT_DESCRIPTIONS,
  SETTLEMENT_LABELS,
  SETTLEMENT_MODES,
  SETTLEMENT_PERIOD_DESCRIPTIONS,
  SETTLEMENT_PERIOD_LABELS,
  SETTLEMENT_PERIODS,
} from "@/lib/constants"

type SettlementMode = (typeof SETTLEMENT_MODES)[number]
type SettlementPeriod = (typeof SETTLEMENT_PERIODS)[number]
type CreditWashPolicy = (typeof CREDIT_WASH_POLICIES)[number]

export function SettingsCarWashForm({
  carWash,
  isOwner,
}: {
  carWash: {
    name: string
    location: string
    defaultSettlementMode: SettlementMode
    settlementPeriod: SettlementPeriod
    creditWashPolicy: CreditWashPolicy
    showReceiptGrossAndPayouts?: boolean
  }
  isOwner: boolean
}) {
  const [name, setName] = useState(carWash.name)
  const [location, setLocation] = useState(carWash.location)
  const [defaultSettlementMode, setDefaultSettlementMode] = useState(
    carWash.defaultSettlementMode
  )
  const [settlementPeriod, setSettlementPeriod] = useState(
    carWash.settlementPeriod
  )
  const [creditWashPolicy, setCreditWashPolicy] = useState(
    carWash.creditWashPolicy
  )
  const [showReceiptGrossAndPayouts, setShowReceiptGrossAndPayouts] = useState(
    carWash.showReceiptGrossAndPayouts ?? true
  )
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    setName(carWash.name)
    setLocation(carWash.location)
    setDefaultSettlementMode(carWash.defaultSettlementMode)
    setSettlementPeriod(carWash.settlementPeriod)
    setCreditWashPolicy(carWash.creditWashPolicy)
    setShowReceiptGrossAndPayouts(carWash.showReceiptGrossAndPayouts ?? true)
  }, [
    carWash.name,
    carWash.location,
    carWash.defaultSettlementMode,
    carWash.settlementPeriod,
    carWash.creditWashPolicy,
    carWash.showReceiptGrossAndPayouts,
  ])

  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault()
        if (!isOwner) return
        setPending(true)
        const result = await updateCarWash({
          name,
          location,
          defaultSettlementMode,
          settlementPeriod,
          creditWashPolicy,
          showReceiptGrossAndPayouts,
        })
        setPending(false)
        if (!result.ok) {
          setMessage(result.error)
          toast.error(result.error)
          return
        }
        setMessage(null)
        toast.success("Car wash settings saved")
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={!isOwner}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="location">Location</Label>
        <Input
          id="location"
          name="location"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          disabled={!isOwner}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="defaultSettlementMode">Who collects payment</Label>
        <Select
          id="defaultSettlementMode"
          name="defaultSettlementMode"
          value={defaultSettlementMode}
          onChange={(event) =>
            setDefaultSettlementMode(event.target.value as SettlementMode)
          }
          disabled={!isOwner}
        >
          {SETTLEMENT_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {SETTLEMENT_LABELS[mode]}
            </option>
          ))}
        </Select>
        <p className="text-sm text-muted-foreground">
          {SETTLEMENT_DESCRIPTIONS[defaultSettlementMode]} Applies to new washes.
        </p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="settlementPeriod">Settlement period</Label>
        <Select
          id="settlementPeriod"
          name="settlementPeriod"
          value={settlementPeriod}
          onChange={(event) =>
            setSettlementPeriod(event.target.value as SettlementPeriod)
          }
          disabled={!isOwner}
        >
          {SETTLEMENT_PERIODS.map((period) => (
            <option key={period} value={period}>
              {SETTLEMENT_PERIOD_LABELS[period]}
            </option>
          ))}
        </Select>
        <p className="text-sm text-muted-foreground">
          {SETTLEMENT_PERIOD_DESCRIPTIONS[settlementPeriod]} Worker balances carry
          until you settle.
        </p>
      </div>
      {defaultSettlementMode === "OWNER_CUT" ? (
        <div className="grid gap-2">
          <Label htmlFor="creditWashPolicy">Credit washes</Label>
          <Select
            id="creditWashPolicy"
            name="creditWashPolicy"
            value={creditWashPolicy}
            onChange={(event) =>
              setCreditWashPolicy(event.target.value as CreditWashPolicy)
            }
            disabled={!isOwner}
          >
            {CREDIT_WASH_POLICIES.map((policy) => (
              <option key={policy} value={policy}>
                {CREDIT_WASH_POLICY_LABELS[policy]}
              </option>
            ))}
          </Select>
          <p className="text-sm text-muted-foreground">
            {CREDIT_WASH_POLICY_DESCRIPTIONS[creditWashPolicy]}
          </p>
        </div>
      ) : null}
      <div className="grid gap-2">
        <Label>Receipt</Label>
        <div className="overflow-hidden bg-card dark:bg-secondary">
          <button
            type="button"
            role="switch"
            aria-checked={showReceiptGrossAndPayouts}
            disabled={!isOwner}
            onClick={() =>
              setShowReceiptGrossAndPayouts((current) => !current)
            }
            className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-left disabled:opacity-60"
          >
            <span>
              <span className="block text-sm font-medium">
                Show gross & worker payouts on receipts
              </span>
              <span className="block text-xs text-muted-foreground">
                Turn off if this car wash only wants total income, expenses, and
                net profit on receipts.
              </span>
            </span>
            <span
              className={cn(
                "relative h-8 w-14 shrink-0",
                showReceiptGrossAndPayouts ? "bg-primary" : "bg-border"
              )}
              aria-hidden="true"
            >
              <span
                className={cn(
                  "absolute top-1 left-1 size-6 transition-transform duration-150",
                  showReceiptGrossAndPayouts
                    ? "translate-x-6 bg-primary-foreground"
                    : "translate-x-0 bg-foreground"
                )}
              />
            </span>
          </button>
        </div>
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
      {isOwner ? (
        <Button type="submit" className="min-h-12" disabled={pending}>
          {pending ? "Saving..." : "Save car wash"}
        </Button>
      ) : null}
    </form>
  )
}
