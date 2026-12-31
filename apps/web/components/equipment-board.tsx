"use client"

import { useMemo, useState } from "react"
import { ChevronRight, Plus } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  addStandardEquipmentKit,
  deactivateEquipment,
  saveEquipment,
  updateEquipmentOps,
} from "@/actions/equipment"
import { BottomSheet } from "@/components/bottom-sheet"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { PageHeader } from "@/components/site-format"
import { Input, Label, Select, Textarea } from "@/components/ui/field"
import { EQUIPMENT_STATUS_LABELS, EQUIPMENT_STATUSES } from "@/lib/constants"
import { formatKigaliDate, formatKigaliDateTime, formatKigaliTime } from "@/lib/dates"
import {
  equipmentMatchesQuery,
  formatEquipmentReading,
  parseEquipmentReading,
  readingToInputValue,
} from "@/lib/equipment"
import {
  equipmentStatusTone,
  statusBadgeClass,
  statusTextClass,
} from "@/lib/status"

type EquipmentHistoryEvent = {
  id: string
  status: "IN_SERVICE" | "OUT_OF_SERVICE"
  note: string
  readingValue: number | null
  createdAt: string
}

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
  history: EquipmentHistoryEvent[]
}

type Filter = "all" | "out"
type SheetMode = "ops" | "edit" | "add"

export function EquipmentBoard({
  items,
  hasAnyEquipment,
  isOwner,
}: {
  items: EquipmentItem[]
  hasAnyEquipment: boolean
  isOwner: boolean
}) {
  const [filter, setFilter] = useState<Filter>("all")
  const [query, setQuery] = useState("")
  const [message, setMessage] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sheetMode, setSheetMode] = useState<SheetMode | null>(null)

  const outCount = items.filter(
    (item) => item.status === "OUT_OF_SERVICE"
  ).length
  const selected = items.find((item) => item.id === selectedId) ?? null

  const visible = useMemo(() => {
    const ranked = [...items].sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "OUT_OF_SERVICE" ? -1 : 1
      }
      return a.name.localeCompare(b.name)
    })
    const filtered =
      filter === "out"
        ? ranked.filter((item) => item.status === "OUT_OF_SERVICE")
        : ranked
    return filtered.filter((item) => equipmentMatchesQuery(item, query))
  }, [filter, items, query])

  async function refresh(
    result: { ok: boolean; error?: string },
    success: string,
    description?: string
  ) {
    if (!result.ok) {
      const err = result.error ?? "Something went wrong."
      toast.error(err)
      return false
    }
    setMessage(null)
    toast.success(success, description ? { description } : undefined)
    setSelectedId(null)
    setSheetMode(null)
    return true
  }

  function openItem(id: string) {
    setMessage(null)
    setSelectedId(id)
    setSheetMode("ops")
  }

  function closeSheet() {
    setSelectedId(null)
    setSheetMode(null)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        label="Site"
        title="Equipment"
        description="Track status, maintenance notes, and latest readings."
        action={
          isOwner ? (
            <Button
              type="button"
              variant="secondary"
              className="min-h-12"
              onClick={() => {
                setMessage(null)
                setSelectedId(null)
                setSheetMode("add")
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add
            </Button>
          ) : null
        }
      />

      {message ? (
        <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
          {message}
        </p>
      ) : null}

      <div className="grid gap-2">
        <Label htmlFor="equipment-search">Search equipment</Label>
        <Input
          id="equipment-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, note, or status"
          autoComplete="off"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["all", `All (${items.length})`],
            ["out", `Out of service (${outCount})`],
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
                  "Standard equipment kit added"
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
          {query.trim()
            ? "No equipment matches that search."
            : "Nothing is out of service."}
        </p>
      ) : null}

      {visible.length > 0 ? (
        <div className="overflow-hidden bg-card">
          {visible.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openItem(item.id)}
              className={cn(
                "flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left",
                index > 0 ? "border-t border-border" : ""
              )}
            >
              <span className="min-w-0">
                <span className="block font-medium">{item.name}</span>
                <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                  {itemDetail(item)}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center px-2 py-0.5 text-xs font-medium",
                    statusBadgeClass(equipmentStatusTone(item.status))
                  )}
                >
                  {EQUIPMENT_STATUS_LABELS[item.status]}
                </span>
                <ChevronRight
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <BottomSheet
        open={sheetMode === "ops" && selected !== null}
        title={selected?.name ?? "Equipment"}
        subtitle={
          selected
            ? `Last updated ${formatKigaliDateTime(selected.updatedAt)}`
            : undefined
        }
        actionLabel={isOwner ? "Edit" : undefined}
        showClose
        onAction={() => setSheetMode("edit")}
        onClose={closeSheet}
      >
        {selected ? (
          <EquipmentOpsForm
            key={`${selected.id}-${selected.updatedAt}`}
            item={selected}
            onSaved={refresh}
          />
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={sheetMode === "edit" && selected !== null}
        title={selected?.name ?? "Edit item"}
        subtitle="Name, reading, and unit"
        actionLabel="Back"
        showClose
        onAction={() => setSheetMode("ops")}
        onClose={closeSheet}
      >
        {selected ? (
          <EquipmentEditForm
            key={selected.id}
            item={selected}
            onSaved={refresh}
          />
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={sheetMode === "add"}
        title="Add equipment"
        subtitle="Name the item and choose whether it tracks a reading."
        showClose
        onClose={closeSheet}
      >
        <EquipmentAddForm onSaved={refresh} />
      </BottomSheet>
    </div>
  )
}

function itemDetail(item: EquipmentItem) {
  const time = formatKigaliDateTime(item.updatedAt)
  if (item.tracksReading) {
    return `${formatEquipmentReading(
      item.readingValue,
      item.readingDecimals,
      item.readingUnit
    )} · ${time}`
  }
  if (item.note) return `${item.note} · ${time}`
  return time
}

function EquipmentOpsForm({
  item,
  onSaved,
}: {
  item: EquipmentItem
  onSaved: (
    result: { ok: boolean; error?: string },
    success: string,
    description?: string
  ) => Promise<boolean>
}) {
  const [status, setStatus] = useState(item.status)
  const [note, setNote] = useState("")
  const [reading, setReading] = useState(
    readingToInputValue(item.readingValue, item.readingDecimals)
  )
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-1 bg-muted p-1">
        {EQUIPMENT_STATUSES.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setStatus(value)}
            className={cn(
              "min-h-12 px-3 text-sm font-medium",
              status === value
                ? cn(
                    "bg-card dark:bg-secondary",
                    statusTextClass(equipmentStatusTone(value))
                  )
                : "text-muted-foreground"
            )}
          >
            {EQUIPMENT_STATUS_LABELS[value]}
          </button>
        ))}
      </div>

      {item.tracksReading ? (
        <div className="grid gap-2">
          <Label htmlFor={`reading-${item.id}`}>
            {item.readingUnit === "bar"
              ? "Pressure reading (bar)"
              : `Reading${item.readingUnit ? ` (${item.readingUnit})` : ""}`}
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
        <Label htmlFor={`note-${item.id}`}>Add maintenance note</Label>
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

      <div className="grid gap-2">
        <p className="text-sm font-medium">Maintenance history</p>
        {item.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No maintenance notes yet.
          </p>
        ) : (
          <ol className="overflow-hidden bg-muted">
            {item.history.map((event, index) => (
              <li
                key={event.id}
                className={cn(
                  "px-3 py-3",
                  index > 0 ? "border-t border-border" : ""
                )}
              >
                <p className="text-sm font-medium">
                  <span
                    className={statusTextClass(
                      equipmentStatusTone(event.status)
                    )}
                  >
                    {EQUIPMENT_STATUS_LABELS[event.status]}
                  </span>
                  {event.note ? ` · ${event.note}` : ""}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {formatKigaliDate(event.createdAt)} ·{" "}
                  {formatKigaliTime(event.createdAt)}
                  {item.tracksReading
                    ? ` · ${formatEquipmentReading(
                        event.readingValue,
                        item.readingDecimals,
                        item.readingUnit
                      )}`
                    : ""}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>

      {error ? (
        <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
          {error}
        </p>
      ) : null}

      <Button
        type="button"
        className="min-h-12 w-full text-base"
        disabled={pending}
        onClick={async () => {
          setError(null)
          const nextNote = note.trim() || item.note
          if (status === "OUT_OF_SERVICE" && !nextNote) {
            setError("Add a note explaining why this item is out of service.")
            return
          }

          let readingValue: number | null | undefined
          if (item.tracksReading) {
            const parsed = parseEquipmentReading(reading, item.readingDecimals)
            if (!parsed.ok) {
              setError(parsed.error)
              return
            }
            readingValue = parsed.value
          }

          setPending(true)
          const result = await updateEquipmentOps({
            id: item.id,
            status,
            note: nextNote,
            readingValue,
          })
          const ok = await onSaved(
            result,
            `${item.name} updated`,
            EQUIPMENT_STATUS_LABELS[status]
          )
          if (!ok) {
            setError(
              result.ok ? "Could not save this update." : result.error
            )
            setPending(false)
          }
        }}
      >
        {pending ? "Saving..." : "Save update"}
      </Button>
    </div>
  )
}

function ReadingFields({
  idPrefix,
  tracksReading,
  readingUnit,
  readingDecimals,
  onTracksReadingChange,
  onReadingUnitChange,
  onReadingDecimalsChange,
}: {
  idPrefix: string
  tracksReading: boolean
  readingUnit: string
  readingDecimals: number
  onTracksReadingChange: (value: boolean) => void
  onReadingUnitChange: (value: string) => void
  onReadingDecimalsChange: (value: number) => void
}) {
  return (
    <>
      <label className="flex min-h-12 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={tracksReading}
          onChange={(event) => onTracksReadingChange(event.target.checked)}
        />
        Track a reading
      </label>
      {tracksReading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor={`${idPrefix}-unit`}>Unit</Label>
            <Input
              id={`${idPrefix}-unit`}
              value={readingUnit}
              onChange={(event) => onReadingUnitChange(event.target.value)}
              placeholder="% or bar"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${idPrefix}-decimals`}>Decimals</Label>
            <Select
              id={`${idPrefix}-decimals`}
              value={String(readingDecimals)}
              onChange={(event) =>
                onReadingDecimalsChange(Number(event.target.value))
              }
            >
              <option value="0">Whole number</option>
              <option value="1">One decimal</option>
            </Select>
          </div>
        </div>
      ) : null}
    </>
  )
}

function EquipmentEditForm({
  item,
  onSaved,
}: {
  item: EquipmentItem
  onSaved: (
    result: { ok: boolean; error?: string },
    success: string,
    description?: string
  ) => Promise<boolean>
}) {
  const [pending, setPending] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [name, setName] = useState(item.name)
  const [nameError, setNameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [tracksReading, setTracksReading] = useState(item.tracksReading)
  const [readingUnit, setReadingUnit] = useState(item.readingUnit)
  const [readingDecimals, setReadingDecimals] = useState(item.readingDecimals)

  async function remove() {
    setPending(true)
    setFormError(null)
    const result = await deactivateEquipment(item.id)
    const ok = await onSaved(result, `${item.name} removed`)
    setPending(false)
    if (!ok) {
      setFormError(result.ok ? "Could not remove this item." : result.error)
      return
    }
    setConfirmRemove(false)
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        if (!name.trim()) {
          setNameError("Enter an equipment name.")
          return
        }
        setNameError(null)
        setFormError(null)
        setPending(true)
        const result = await saveEquipment({
          id: item.id,
          name,
          tracksReading,
          readingUnit,
          readingDecimals,
        })
        const ok = await onSaved(result, `${name.trim()} saved`)
        if (!ok) {
          setFormError(result.ok ? "Could not save this item." : result.error)
          setPending(false)
        }
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor={`edit-name-${item.id}`}>Name</Label>
        <Input
          id={`edit-name-${item.id}`}
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            if (nameError) setNameError(null)
          }}
          aria-invalid={Boolean(nameError)}
        />
        {nameError ? (
          <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
            {nameError}
          </p>
        ) : null}
      </div>
      <ReadingFields
        idPrefix={`edit-${item.id}`}
        tracksReading={tracksReading}
        readingUnit={readingUnit}
        readingDecimals={readingDecimals}
        onTracksReadingChange={setTracksReading}
        onReadingUnitChange={setReadingUnit}
        onReadingDecimalsChange={setReadingDecimals}
      />
      {formError ? (
        <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
          {formError}
        </p>
      ) : null}
      <Button type="submit" className="min-h-12" disabled={pending}>
        {pending ? "Saving..." : "Save item"}
      </Button>
      <Button
        type="button"
        variant="secondary"
        className={cn("min-h-12", statusTextClass("danger"))}
        disabled={pending}
        onClick={() => setConfirmRemove(true)}
      >
        Remove
      </Button>
      <ConfirmDialog
        open={confirmRemove}
        title="Remove this equipment?"
        description={item.name}
        confirmLabel="Remove"
        pending={pending}
        pendingLabel="Removing..."
        onCancel={() => {
          if (!pending) setConfirmRemove(false)
        }}
        onConfirm={remove}
      >
        <p className="text-sm text-muted-foreground">
          This hides the item from the equipment list. Status history for this
          item will no longer appear on the board.
        </p>
      </ConfirmDialog>
    </form>
  )
}

function EquipmentAddForm({
  onSaved,
}: {
  onSaved: (
    result: { ok: boolean; error?: string },
    success: string,
    description?: string
  ) => Promise<boolean>
}) {
  const [pending, setPending] = useState(false)
  const [name, setName] = useState("")
  const [nameError, setNameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [tracksReading, setTracksReading] = useState(false)
  const [readingUnit, setReadingUnit] = useState("")
  const [readingDecimals, setReadingDecimals] = useState(0)

  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        if (!name.trim()) {
          setNameError("Enter an equipment name.")
          return
        }
        setNameError(null)
        setFormError(null)
        setPending(true)
        const result = await saveEquipment({
          name,
          tracksReading,
          readingUnit,
          readingDecimals,
        })
        const ok = await onSaved(result, `${name.trim()} added`)
        if (!ok) {
          setFormError(result.ok ? "Could not add this item." : result.error)
          setPending(false)
        }
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="new-name">Name</Label>
        <Input
          id="new-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            if (nameError) setNameError(null)
          }}
          placeholder="Water tank"
          aria-invalid={Boolean(nameError)}
        />
        {nameError ? (
          <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
            {nameError}
          </p>
        ) : null}
      </div>
      <ReadingFields
        idPrefix="new"
        tracksReading={tracksReading}
        readingUnit={readingUnit}
        readingDecimals={readingDecimals}
        onTracksReadingChange={setTracksReading}
        onReadingUnitChange={setReadingUnit}
        onReadingDecimalsChange={setReadingDecimals}
      />
      {formError ? (
        <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
          {formError}
        </p>
      ) : null}
      <Button type="submit" className="min-h-12" disabled={pending}>
        {pending ? "Adding..." : "Add equipment"}
      </Button>
    </form>
  )
}
