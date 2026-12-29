"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"

import { updateCarWash } from "@/actions/settings"
import { Input, Label, Select } from "@/components/ui/field"
import { SETTLEMENT_LABELS, SETTLEMENT_MODES } from "@/lib/constants"

export function SettingsCarWashForm({
  carWash,
  isOwner,
}: {
  carWash: {
    name: string
    location: string
    defaultSettlementMode: "OWNER_CUT" | "PAY_AT_COUNTER"
  }
  isOwner: boolean
}) {
  const [name, setName] = useState(carWash.name)
  const [location, setLocation] = useState(carWash.location)
  const [defaultSettlementMode, setDefaultSettlementMode] = useState(
    carWash.defaultSettlementMode
  )
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    setName(carWash.name)
    setLocation(carWash.location)
    setDefaultSettlementMode(carWash.defaultSettlementMode)
  }, [carWash.name, carWash.location, carWash.defaultSettlementMode])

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
        <Label htmlFor="defaultSettlementMode">Default settlement</Label>
        <Select
          id="defaultSettlementMode"
          name="defaultSettlementMode"
          value={defaultSettlementMode}
          onChange={(event) =>
            setDefaultSettlementMode(
              event.target.value as "OWNER_CUT" | "PAY_AT_COUNTER"
            )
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
          {defaultSettlementMode === "OWNER_CUT"
            ? "Worker collects from the customer and remits the owner's cut. Applies to all new washes for this car wash."
            : "Customer pays at the counter and you pay the worker's share. Applies to all new washes for this car wash."}
        </p>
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
