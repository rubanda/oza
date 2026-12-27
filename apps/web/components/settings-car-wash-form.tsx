"use client"

import { useState } from "react"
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
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  return (
    <form
      className="grid gap-3"
      action={async (formData) => {
        if (!isOwner) return
        setPending(true)
        const result = await updateCarWash({
          name: String(formData.get("name") ?? ""),
          location: String(formData.get("location") ?? ""),
          defaultSettlementMode: String(
            formData.get("defaultSettlementMode") ?? "PAY_AT_COUNTER"
          ),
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
          defaultValue={carWash.name}
          disabled={!isOwner}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="location">Location</Label>
        <Input
          id="location"
          name="location"
          defaultValue={carWash.location}
          disabled={!isOwner}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="defaultSettlementMode">Default settlement</Label>
        <Select
          id="defaultSettlementMode"
          name="defaultSettlementMode"
          defaultValue={carWash.defaultSettlementMode}
          disabled={!isOwner}
        >
          {SETTLEMENT_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {SETTLEMENT_LABELS[mode]}
            </option>
          ))}
        </Select>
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
