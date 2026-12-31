"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"

import { completeOnboarding } from "@/actions/onboarding"
import { OzaLogo } from "@/components/oza-logo"
import { Rule, SectionLabel } from "@/components/site-format"
import { Card, Input, Label, Select } from "@/components/ui/field"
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

export function OnboardingForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [defaultSettlementMode, setDefaultSettlementMode] =
    useState<SettlementMode>("PAY_AT_COUNTER")
  const [settlementPeriod, setSettlementPeriod] =
    useState<SettlementPeriod>("DAILY")
  const [creditWashPolicy, setCreditWashPolicy] =
    useState<CreditWashPolicy>("EXCLUDE_UNTIL_PAID")

  async function onSubmit(formData: FormData) {
    setPending(true)
    setError(null)
    const result = await completeOnboarding({
      name: String(formData.get("name") ?? ""),
      location: String(formData.get("location") ?? ""),
      defaultSettlementMode,
      settlementPeriod,
      creditWashPolicy,
    })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      toast.error(result.error)
      return
    }
    toast.success("Car wash created")
    router.push("/dashboard/settings")
  }

  return (
    <Card className="w-full max-w-md p-6">
      <OzaLogo priority className="h-8" />
      <div className="mt-6">
        <SectionLabel>Setup</SectionLabel>
        <h1 className="mt-3 text-2xl font-medium tracking-tight">
          Set up your car wash
        </h1>
        <Rule />
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        We will add Small Car, SUV, and Big Truck categories so you can start
        logging washes. You can change settlement later in Settings.
      </p>
      <form action={onSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Car wash name</Label>
          <Input id="name" name="name" required enterKeyHint="next" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            name="location"
            placeholder="Kigali"
            enterKeyHint="next"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="defaultSettlementMode">Who collects payment</Label>
          <Select
            id="defaultSettlementMode"
            name="defaultSettlementMode"
            value={defaultSettlementMode}
            onChange={(event) =>
              setDefaultSettlementMode(event.target.value as SettlementMode)
            }
          >
            {SETTLEMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {SETTLEMENT_LABELS[mode]}
              </option>
            ))}
          </Select>
          <p className="text-sm text-muted-foreground">
            {SETTLEMENT_DESCRIPTIONS[defaultSettlementMode]}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="settlementPeriod">Settlement period</Label>
          <Select
            id="settlementPeriod"
            name="settlementPeriod"
            value={settlementPeriod}
            onChange={(event) =>
              setSettlementPeriod(event.target.value as SettlementPeriod)
            }
          >
            {SETTLEMENT_PERIODS.map((period) => (
              <option key={period} value={period}>
                {SETTLEMENT_PERIOD_LABELS[period]}
              </option>
            ))}
          </Select>
          <p className="text-sm text-muted-foreground">
            {SETTLEMENT_PERIOD_DESCRIPTIONS[settlementPeriod]}
          </p>
        </div>
        {defaultSettlementMode === "OWNER_CUT" ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="creditWashPolicy">Credit washes</Label>
            <Select
              id="creditWashPolicy"
              name="creditWashPolicy"
              value={creditWashPolicy}
              onChange={(event) =>
                setCreditWashPolicy(event.target.value as CreditWashPolicy)
              }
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
        {error ? <p className="text-sm">{error}</p> : null}
        <Button type="submit" className="min-h-12" disabled={pending}>
          {pending ? "Saving..." : "Continue"}
          <span aria-hidden="true" className="ml-1">
            ›
          </span>
        </Button>
      </form>
    </Card>
  )
}
