"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"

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
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    setName(carWash.name)
    setLocation(carWash.location)
    setDefaultSettlementMode(carWash.defaultSettlementMode)
    setSettlementPeriod(carWash.settlementPeriod)
    setCreditWashPolicy(carWash.creditWashPolicy)
  }, [
    carWash.name,
    carWash.location,
    carWash.defaultSettlementMode,
    carWash.settlementPeriod,
    carWash.creditWashPolicy,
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
      {message ? <p className="text-sm">{message}</p> : null}
      {isOwner ? (
        <Button type="submit" className="min-h-12" disabled={pending}>
          {pending ? "Saving..." : "Save car wash"}
        </Button>
      ) : null}
    </form>
  )
}
