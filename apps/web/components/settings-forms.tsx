"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import {
  deleteCategory,
  deleteWorker,
  saveCategory,
  saveWorker,
  updateCarWash,
} from "@/actions/settings"
import { ThemePreference } from "@/components/theme-toggle"
import { Badge, Card, Input, Label, Select } from "@/components/ui/field"
import { SETTLEMENT_LABELS, SETTLEMENT_MODES } from "@/lib/constants"
import { formatRwf } from "@/lib/money"

type Category = {
  id: string
  name: string
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
}

type Worker = {
  id: string
  name: string
  phone: string
  commissionType: "DEFAULT" | "PERCENT" | "FIXED"
  commissionValue: number
  isActive: boolean
}

export function SettingsForms({
  carWash,
  categories,
  workers,
  isOwner,
}: {
  carWash: {
    name: string
    location: string
    defaultSettlementMode: "OWNER_CUT" | "PAY_AT_COUNTER"
  }
  categories: Category[]
  workers: Worker[]
  isOwner: boolean
}) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)

  async function refresh(result: { ok: boolean; error?: string }, success: string) {
    if (!result.ok) {
      setMessage(result.error ?? "Something went wrong.")
      return
    }
    setMessage(success)
    router.refresh()
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          {isOwner
            ? "Update the car wash, prices, and workers."
            : "Only the owner can edit these settings."}
        </p>
      </div>
      {message ? <p className="text-sm">{message}</p> : null}

      <Card>
        <h2 className="text-lg font-medium">Appearance</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Use light mode, dark mode, or follow this device.
        </p>
        <div className="mt-4">
          <ThemePreference />
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-medium">Car wash</h2>
        <form
          className="mt-4 grid gap-3"
          action={async (formData) => {
            if (!isOwner) return
            await refresh(
              await updateCarWash({
                name: String(formData.get("name") ?? ""),
                location: String(formData.get("location") ?? ""),
                defaultSettlementMode: String(
                  formData.get("defaultSettlementMode") ?? "PAY_AT_COUNTER"
                ),
              }),
              "Car wash saved."
            )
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
          {isOwner ? (
            <Button type="submit" className="min-h-12">
              Save car wash
            </Button>
          ) : null}
        </form>
      </Card>

      <Card>
        <h2 className="text-lg font-medium">Vehicle categories</h2>
        <div className="mt-4 flex flex-col gap-3">
          {categories.map((category) => (
            <form
              key={category.id}
              className="grid gap-3 rounded-xl border border-border p-3"
              action={async (formData) => {
                if (!isOwner) return
                await refresh(
                  await saveCategory({
                    id: category.id,
                    name: String(formData.get("name") ?? ""),
                    basePrice: Number(formData.get("basePrice") ?? 0),
                    ownerCutAmount: Number(formData.get("ownerCutAmount") ?? 0),
                    workerDefaultShare: Number(
                      formData.get("workerDefaultShare") ?? 0
                    ),
                  }),
                  "Category saved."
                )
              }}
            >
              <Input name="name" defaultValue={category.name} disabled={!isOwner} />
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  name="basePrice"
                  type="number"
                  min={0}
                  defaultValue={category.basePrice}
                  disabled={!isOwner}
                />
                <Input
                  name="ownerCutAmount"
                  type="number"
                  min={0}
                  defaultValue={category.ownerCutAmount}
                  disabled={!isOwner}
                />
                <Input
                  name="workerDefaultShare"
                  type="number"
                  min={0}
                  defaultValue={category.workerDefaultShare}
                  disabled={!isOwner}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Base {formatRwf(category.basePrice)} · Owner cut{" "}
                {formatRwf(category.ownerCutAmount)} · Worker share{" "}
                {formatRwf(category.workerDefaultShare)}
              </p>
              {isOwner ? (
                <div className="flex gap-2">
                  <Button type="submit" className="min-h-12 flex-1">
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-12"
                    onClick={async () =>
                      refresh(await deleteCategory(category.id), "Category removed.")
                    }
                  >
                    Remove
                  </Button>
                </div>
              ) : null}
            </form>
          ))}
        </div>
        {isOwner ? (
          <form
            className="mt-4 grid gap-3 rounded-xl border border-dashed border-border p-3"
            action={async (formData) => {
              await refresh(
                await saveCategory({
                  name: String(formData.get("name") ?? ""),
                  basePrice: Number(formData.get("basePrice") ?? 0),
                  ownerCutAmount: Number(formData.get("ownerCutAmount") ?? 0),
                  workerDefaultShare: Number(
                    formData.get("workerDefaultShare") ?? 0
                  ),
                }),
                "Category added."
              )
            }}
          >
            <p className="text-sm font-medium">Add category</p>
            <Input name="name" placeholder="Name" required />
            <div className="grid gap-3 sm:grid-cols-3">
              <Input name="basePrice" type="number" min={0} placeholder="Base price" required />
              <Input name="ownerCutAmount" type="number" min={0} placeholder="Owner cut" required />
              <Input
                name="workerDefaultShare"
                type="number"
                min={0}
                placeholder="Worker share"
                required
              />
            </div>
            <Button type="submit" className="min-h-12">
              Add category
            </Button>
          </form>
        ) : null}
      </Card>

      <Card>
        <h2 className="text-lg font-medium">Workers</h2>
        <div className="mt-4 flex flex-col gap-3">
          {workers.map((worker) => (
            <form
              key={worker.id}
              className="grid gap-3 rounded-xl border border-border p-3"
              action={async (formData) => {
                if (!isOwner) return
                await refresh(
                  await saveWorker({
                    id: worker.id,
                    name: String(formData.get("name") ?? ""),
                    phone: String(formData.get("phone") ?? ""),
                    commissionType: String(formData.get("commissionType") ?? "DEFAULT"),
                    commissionValue: Number(formData.get("commissionValue") ?? 0),
                    isActive: formData.get("isActive") === "on",
                  }),
                  "Worker saved."
                )
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <Input name="name" defaultValue={worker.name} disabled={!isOwner} />
                <Badge tone={worker.isActive ? "accent" : "muted"}>
                  {worker.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
              <Input
                name="phone"
                defaultValue={worker.phone}
                placeholder="Phone"
                disabled={!isOwner}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  name="commissionType"
                  defaultValue={worker.commissionType}
                  disabled={!isOwner}
                >
                  <option value="DEFAULT">Category default</option>
                  <option value="PERCENT">Percent of charged</option>
                  <option value="FIXED">Fixed RWF</option>
                </Select>
                <Input
                  name="commissionValue"
                  type="number"
                  min={0}
                  defaultValue={worker.commissionValue}
                  disabled={!isOwner}
                />
              </div>
              {isOwner ? (
                <label className="flex min-h-12 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="isActive"
                    defaultChecked={worker.isActive}
                  />
                  Active
                </label>
              ) : null}
              {isOwner ? (
                <div className="flex gap-2">
                  <Button type="submit" className="min-h-12 flex-1">
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-12"
                    onClick={async () =>
                      refresh(await deleteWorker(worker.id), "Worker deactivated.")
                    }
                  >
                    Deactivate
                  </Button>
                </div>
              ) : null}
            </form>
          ))}
        </div>
        {isOwner ? (
          <form
            className="mt-4 grid gap-3 rounded-xl border border-dashed border-border p-3"
            action={async (formData) => {
              await refresh(
                await saveWorker({
                  name: String(formData.get("name") ?? ""),
                  phone: String(formData.get("phone") ?? ""),
                  commissionType: String(formData.get("commissionType") ?? "DEFAULT"),
                  commissionValue: Number(formData.get("commissionValue") ?? 0),
                  isActive: true,
                }),
                "Worker added."
              )
            }}
          >
            <p className="text-sm font-medium">Add worker</p>
            <Input name="name" placeholder="Name" required />
            <Input name="phone" placeholder="Phone" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Select name="commissionType" defaultValue="DEFAULT">
                <option value="DEFAULT">Category default</option>
                <option value="PERCENT">Percent of charged</option>
                <option value="FIXED">Fixed RWF</option>
              </Select>
              <Input
                name="commissionValue"
                type="number"
                min={0}
                defaultValue={0}
              />
            </div>
            <Button type="submit" className="min-h-12">
              Add worker
            </Button>
          </form>
        ) : null}
      </Card>
    </div>
  )
}
