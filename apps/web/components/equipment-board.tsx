"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  addStandardEquipmentKit,
  deactivateEquipment,
  saveEquipment,
  updateEquipmentOps,
} from "@/actions/equipment"
import { PageHeader } from "@/components/site-format"
import { Badge, Input, Label, Select, Textarea } from "@/components/ui/field"
import { EQUIPMENT_STATUS_LABELS, EQUIPMENT_STATUSES } from "@/lib/constants"
import { formatKigaliDate, formatKigaliTime } from "@/lib/dates"
import {
  formatEquipmentReading,
  parseEquipmentReading,
  readingToInputValue,
} from "@/lib/equipment"

type EquipmentItem = {
  id: string
  name: string
  tracksReading: boolean
  readingUnit: string
  readingDecimals: number
  readingValue: number | null
  status: "IN_SERVICE" | "OUT_OF_SERVICE"
  note: string
  updatedAt: string
}

type Filter = "all" | "out"

export function EquipmentBoard({
  items,
  hasAnyEquipment,
  isOwner,
}: {
  items: EquipmentItem[]
  hasAnyEquipment: boolean
  isOwner: boolean
}) {
  const router = useRouter()
  const [filter, setFilter] = useState<Filter>("all")
  const [message, setMessage] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  const visible = useMemo(() => {
    if (filter === "out") {
      return items.filter((item) => item.status === "OUT_OF_SERVICE")
    }
    return items
  }, [filter, items])

  async function refresh(
    result: { ok: boolean; error?: string },
    success: string
  ) {
    if (!result.ok) {
      setMessage(result.error ?? "Something went wrong.")
      return
    }
    setMessage(success)
    setEditingId(null)
    router.refresh()
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        label="Site"
        title="Equipment"
        description="Track what is working, what is in maintenance, and the latest tank or pressure reading."
      />

      {message ? <p className="text-sm">{message}</p> : null}

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["all", "All"],
            ["out", "Out of service"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cn(
              "min-h-12 px-3 text-sm font-medium",
              filter === value
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-foreground hover:bg-muted"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="grid gap-3 bg-card p-4">
          <p className="text-sm text-muted-foreground">
            {hasAnyEquipment
              ? "No active equipment on this list."
              : "No equipment yet. Add the standard kit or a custom item."}
          </p>
          {isOwner && !hasAnyEquipment ? (
            <Button
              type="button"
              className="min-h-12"
              onClick={async () =>
                refresh(
                  await addStandardEquipmentKit(),
                  "Standard kit added."
                )
              }
            >
              Add standard kit
            </Button>
          ) : null}
        </div>
      ) : null}

      {visible.length === 0 && items.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing is out of service.
        </p>
      ) : null}

      {visible.map((item) => (
        <EquipmentCard
          key={`${item.id}-${item.updatedAt}`}
          item={item}
          isOwner={isOwner}
          editing={editingId === item.id}
          onEdit={() => setEditingId(item.id)}
          onCancelEdit={() => setEditingId(null)}
          onSaved={refresh}
        />
      ))}

      {isOwner ? (
        <form
          className="grid gap-3 bg-card p-4"
          action={async (formData) => {
            const tracksReading = formData.get("tracksReading") === "on"
            await refresh(
              await saveEquipment({
                name: String(formData.get("name") ?? ""),
                tracksReading,
                readingUnit: String(formData.get("readingUnit") ?? ""),
                readingDecimals: Number(formData.get("readingDecimals") ?? 0),
              }),
              "Equipment added."
            )
          }}
        >
          <p className="font-medium">Add item</p>
          <div className="grid gap-2">
            <Label htmlFor="new-name">Name</Label>
            <Input id="new-name" name="name" placeholder="Water tank" required />
          </div>
          <label className="flex min-h-12 items-center gap-2 text-sm">
            <input type="checkbox" name="tracksReading" />
            Track a reading
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="new-unit">Unit</Label>
              <Input
                id="new-unit"
                name="readingUnit"
                placeholder="% or bar"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-decimals">Decimals</Label>
              <Select id="new-decimals" name="readingDecimals" defaultValue="0">
                <option value="0">Whole number</option>
                <option value="1">One decimal</option>
              </Select>
            </div>
          </div>
          <Button type="submit" className="min-h-12">
            Add equipment
          </Button>
        </form>
      ) : null}
    </div>
  )
}

function EquipmentCard({
  item,
  isOwner,
  editing,
  onEdit,
  onCancelEdit,
  onSaved,
}: {
  item: EquipmentItem
  isOwner: boolean
  editing: boolean
  onEdit: () => void
  onCancelEdit: () => void
  onSaved: (
    result: { ok: boolean; error?: string },
    success: string
  ) => Promise<void>
}) {
  const [status, setStatus] = useState(item.status)
  const [note, setNote] = useState(item.note)
  const [reading, setReading] = useState(
    readingToInputValue(item.readingValue, item.readingDecimals)
  )
  const [localError, setLocalError] = useState<string | null>(null)

  const outOfService = item.status === "OUT_OF_SERVICE"

  return (
    <div className="grid gap-3 bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-medium">{item.name}</p>
          <p className="text-sm text-muted-foreground">
            Updated {formatKigaliDate(item.updatedAt)} ·{" "}
            {formatKigaliTime(item.updatedAt)}
          </p>
        </div>
        <Badge tone={outOfService ? "strong" : "muted"}>
          {EQUIPMENT_STATUS_LABELS[item.status]}
        </Badge>
      </div>

      {item.tracksReading ? (
        <p className="text-sm">
          <span className="text-muted-foreground">Reading · </span>
          <span className="font-medium">
            {formatEquipmentReading(
              item.readingValue,
              item.readingDecimals,
              item.readingUnit
            )}
          </span>
        </p>
      ) : null}

      {item.note ? (
        <p className="text-sm text-muted-foreground">{item.note}</p>
      ) : null}

      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-2">
          {EQUIPMENT_STATUSES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatus(value)}
              className={cn(
                "min-h-12 px-3 text-sm font-medium",
                status === value
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-foreground hover:bg-muted"
              )}
            >
              {EQUIPMENT_STATUS_LABELS[value]}
            </button>
          ))}
        </div>

        {item.tracksReading ? (
          <div className="grid gap-2">
            <Label htmlFor={`reading-${item.id}`}>
              Current reading{item.readingUnit ? ` (${item.readingUnit})` : ""}
            </Label>
            <Input
              id={`reading-${item.id}`}
              inputMode="decimal"
              value={reading}
              onChange={(event) => setReading(event.target.value)}
              placeholder={item.readingDecimals === 1 ? "3.2" : "70"}
            />
          </div>
        ) : null}

        <div className="grid gap-2">
          <Label htmlFor={`note-${item.id}`}>Note</Label>
          <Textarea
            id={`note-${item.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              status === "OUT_OF_SERVICE" ? "Pump leaking" : "Optional note"
            }
            maxLength={200}
          />
        </div>

        {localError ? <p className="text-sm">{localError}</p> : null}

        <Button
          type="button"
          className="min-h-12"
          onClick={async () => {
            setLocalError(null)
            let readingValue: number | null | undefined
            if (item.tracksReading) {
              const parsed = parseEquipmentReading(
                reading,
                item.readingDecimals
              )
              if (!parsed.ok) {
                setLocalError(parsed.error)
                return
              }
              readingValue = parsed.value
            }

            await onSaved(
              await updateEquipmentOps({
                id: item.id,
                status,
                note,
                readingValue,
              }),
              `${item.name} updated.`
            )
          }}
        >
          Save update
        </Button>
      </div>

      {isOwner ? (
        editing ? (
          <form
            className="grid gap-3 border-t border-border pt-3"
            action={async (formData) => {
              const tracksReading = formData.get("tracksReading") === "on"
              await onSaved(
                await saveEquipment({
                  id: item.id,
                  name: String(formData.get("name") ?? ""),
                  tracksReading,
                  readingUnit: String(formData.get("readingUnit") ?? ""),
                  readingDecimals: Number(formData.get("readingDecimals") ?? 0),
                }),
                "Equipment saved."
              )
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor={`edit-name-${item.id}`}>Name</Label>
              <Input
                id={`edit-name-${item.id}`}
                name="name"
                defaultValue={item.name}
                required
              />
            </div>
            <label className="flex min-h-12 items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="tracksReading"
                defaultChecked={item.tracksReading}
              />
              Track a reading
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor={`edit-unit-${item.id}`}>Unit</Label>
                <Input
                  id={`edit-unit-${item.id}`}
                  name="readingUnit"
                  defaultValue={item.readingUnit}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`edit-decimals-${item.id}`}>Decimals</Label>
                <Select
                  id={`edit-decimals-${item.id}`}
                  name="readingDecimals"
                  defaultValue={String(item.readingDecimals)}
                >
                  <option value="0">Whole number</option>
                  <option value="1">One decimal</option>
                </Select>
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="min-h-12 flex-1">
                Save item
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="min-h-12"
                onClick={onCancelEdit}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-12"
                onClick={async () =>
                  onSaved(
                    await deactivateEquipment(item.id),
                    "Equipment removed."
                  )
                }
              >
                Remove
              </Button>
            </div>
          </form>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-12"
            onClick={onEdit}
          >
            Edit item
          </Button>
        )
      ) : null}
    </div>
  )
}
