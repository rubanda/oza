"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { deleteWorker, saveWorker } from "@/actions/settings"
import { Input, Label, Select } from "@/components/ui/field"

type Worker = {
  id: string
  name: string
  phone: string
  commissionType: "DEFAULT" | "PERCENT" | "FIXED"
  commissionValue: number
  isActive: boolean
}

export function SettingsWorkerForm({
  worker,
  isOwner,
}: {
  worker?: Worker
  isOwner: boolean
}) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const isNew = !worker

  return (
    <form
      className="grid gap-3"
      action={async (formData) => {
        if (!isOwner) return
        const result = await saveWorker({
          id: worker?.id,
          name: String(formData.get("name") ?? ""),
          phone: String(formData.get("phone") ?? ""),
          commissionType: String(formData.get("commissionType") ?? "DEFAULT"),
          commissionValue: Number(formData.get("commissionValue") ?? 0),
          isActive: isNew ? true : formData.get("isActive") === "on",
        })
        if (!result.ok) {
          setMessage(result.error)
          return
        }
        if (isNew) {
          router.push("/dashboard/settings/workers")
          router.refresh()
          return
        }
        setMessage("Worker saved.")
        router.refresh()
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={worker?.name}
          required
          autoComplete="name"
          disabled={!isOwner}
        />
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
          defaultValue={worker?.commissionType ?? "DEFAULT"}
          disabled={!isOwner}
        >
          <option value="DEFAULT">Category default</option>
          <option value="PERCENT">Percent of charged</option>
          <option value="FIXED">Fixed RWF</option>
        </Select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="commissionValue">Commission value</Label>
        <Input
          id="commissionValue"
          name="commissionValue"
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={worker?.commissionValue ?? 0}
          disabled={!isOwner}
        />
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
      {message ? <p className="text-sm">{message}</p> : null}
      {isOwner ? (
        <div className="flex gap-2">
          <Button type="submit" className="min-h-12 flex-1">
            {isNew ? "Add worker" : "Save"}
          </Button>
          {worker ? (
            <Button
              type="button"
              variant="secondary"
              className="min-h-12"
              onClick={async () => {
                const result = await deleteWorker(worker.id)
                if (!result.ok) {
                  setMessage(result.error)
                  return
                }
                router.push("/dashboard/settings/workers")
                router.refresh()
              }}
            >
              Deactivate
            </Button>
          ) : null}
        </div>
      ) : null}
    </form>
  )
}
