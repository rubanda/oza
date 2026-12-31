"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { deleteWorker, saveWorker } from "@/actions/settings"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Input, Label, Select } from "@/components/ui/field"
import {
  SETTLEMENT_PERIOD_LABELS,
  SETTLEMENT_PERIODS,
} from "@/lib/constants"
import { statusTextClass } from "@/lib/status"

type Worker = {
  id: string
  name: string
  phone: string
  commissionType: "DEFAULT" | "PERCENT" | "FIXED"
  commissionValue: number
  settlementPeriod?: "DAILY" | "WEEKLY" | "MONTHLY" | null
  isActive: boolean
}

export function SettingsWorkerForm({
  worker,
  isOwner,
  existingNames = [],
}: {
  worker?: Worker
  isOwner: boolean
  existingNames?: string[]
}) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [confirmDeactivate, setConfirmDeactivate] = useState(false)
  const [nameValue, setNameValue] = useState(worker?.name ?? "")
  const [commissionType, setCommissionType] = useState<
    Worker["commissionType"]
  >(worker?.commissionType ?? "DEFAULT")
  const [settlementPeriod, setSettlementPeriod] = useState<
    "INHERIT" | "DAILY" | "WEEKLY" | "MONTHLY"
  >(worker?.settlementPeriod ?? "INHERIT")
  const isNew = !worker
  const showCommissionValue = commissionType !== "DEFAULT"
  const duplicateNameWarning =
    nameValue.trim().length > 0 &&
    existingNames.some(
      (name) =>
        name.trim().toLowerCase() === nameValue.trim().toLowerCase() &&
        name.trim().toLowerCase() !== (worker?.name ?? "").trim().toLowerCase()
    )

  return (
    <>
      <form
        className="grid gap-3"
        action={async (formData) => {
          if (!isOwner) return
          const submittedName = String(formData.get("name") ?? "").trim()
          setPending(true)
          const result = await saveWorker({
            id: worker?.id,
            name: submittedName,
            phone: String(formData.get("phone") ?? ""),
            commissionType,
            commissionValue:
              commissionType === "DEFAULT"
                ? 0
                : Number(formData.get("commissionValue") ?? 0),
            settlementPeriod:
              settlementPeriod === "INHERIT" ? null : settlementPeriod,
            isActive: isNew ? true : formData.get("isActive") === "on",
          })
          setPending(false)
          if (!result.ok) {
            setMessage(result.error)
            toast.error(result.error)
            return
          }
          if (isNew) {
            toast.success(`${submittedName || "Worker"} added`)
            router.push("/dashboard/settings/workers")
            return
          }
          setMessage(null)
          toast.success(`${submittedName || "Worker"} updated`)
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            value={nameValue}
            onChange={(event) => setNameValue(event.target.value)}
            required
            autoComplete="name"
            disabled={!isOwner}
          />
          {duplicateNameWarning ? (
            <p className={cn("text-sm", statusTextClass("warning"))} role="status">
              Another worker already uses this name. Add a phone number so they
              can be told apart when assigning washes.
            </p>
          ) : null}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            defaultValue={worker?.phone}
            disabled={!isOwner}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="commissionType">Commission</Label>
          <Select
            id="commissionType"
            name="commissionType"
            value={commissionType}
            disabled={!isOwner}
            onChange={(event) =>
              setCommissionType(
                event.target.value as Worker["commissionType"]
              )
            }
          >
            <option value="DEFAULT">Category default</option>
            <option value="PERCENT">Percent of charged</option>
            <option value="FIXED">Fixed RWF</option>
          </Select>
        </div>
        {showCommissionValue ? (
          <div className="grid gap-2">
            <Label htmlFor="commissionValue">Commission value</Label>
            <Input
              id="commissionValue"
              name="commissionValue"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={
                worker?.commissionType === "DEFAULT"
                  ? ""
                  : (worker?.commissionValue ?? "")
              }
              disabled={!isOwner}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Uses the worker share from the vehicle category.
          </p>
        )}
        <div className="grid gap-2">
          <Label htmlFor="settlementPeriod">Settlement period</Label>
          <Select
            id="settlementPeriod"
            name="settlementPeriod"
            value={settlementPeriod}
            disabled={!isOwner}
            onChange={(event) =>
              setSettlementPeriod(
                event.target.value as
                  | "INHERIT"
                  | "DAILY"
                  | "WEEKLY"
                  | "MONTHLY"
              )
            }
          >
            <option value="INHERIT">Same as car wash</option>
            {SETTLEMENT_PERIODS.map((period) => (
              <option key={period} value={period}>
                {SETTLEMENT_PERIOD_LABELS[period]}
              </option>
            ))}
          </Select>
          <p className="text-sm text-muted-foreground">
            Optional override for this washer only.
          </p>
        </div>
        {worker && isOwner ? (
          <label className="flex min-h-12 items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={worker.isActive}
            />
            Active
          </label>
        ) : null}
        {message ? (
          <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
            {message}
          </p>
        ) : null}
        {isOwner ? (
          <div className="flex gap-2">
            <Button
              type="submit"
              className="min-h-12 flex-1"
              disabled={pending}
            >
              {pending ? "Saving..." : isNew ? "Add worker" : "Save"}
            </Button>
            {worker ? (
              <Button
                type="button"
                variant="secondary"
                className={cn("min-h-12", statusTextClass("danger"))}
                disabled={pending}
                onClick={() => setConfirmDeactivate(true)}
              >
                Deactivate
              </Button>
            ) : null}
          </div>
        ) : null}
      </form>
      {worker ? (
        <ConfirmDialog
          open={confirmDeactivate}
          title="Deactivate this worker?"
          description={worker.name}
          confirmLabel="Deactivate"
          pending={pending}
          pendingLabel="Deactivating..."
          onCancel={() => {
            if (!pending) setConfirmDeactivate(false)
          }}
          onConfirm={async () => {
            setPending(true)
            const result = await deleteWorker(worker.id)
            setPending(false)
            if (!result.ok) {
              setConfirmDeactivate(false)
              setMessage(result.error)
              toast.error(result.error)
              return
            }
            toast.success(`${worker.name} deactivated`)
            router.push("/dashboard/settings/workers")
          }}
        >
          <p className="text-sm text-muted-foreground">
            This worker will no longer appear when logging a new wash.
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  )
}
