"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { deleteCategory, saveCategory } from "@/actions/settings"
import { Input, Label } from "@/components/ui/field"

type Category = {
  id: string
  name: string
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
}

export function SettingsCategoryForm({
  category,
  isOwner,
}: {
  category?: Category
  isOwner: boolean
}) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const isNew = !category

  return (
    <form
      className="grid gap-3"
      action={async (formData) => {
        if (!isOwner) return
        const result = await saveCategory({
          id: category?.id,
          name: String(formData.get("name") ?? ""),
          basePrice: Number(formData.get("basePrice") ?? 0),
          ownerCutAmount: Number(formData.get("ownerCutAmount") ?? 0),
          workerDefaultShare: Number(formData.get("workerDefaultShare") ?? 0),
        })
        if (!result.ok) {
          setMessage(result.error)
          return
        }
        if (isNew) {
          router.push("/dashboard/settings/categories")
          router.refresh()
          return
        }
        setMessage("Category saved.")
        router.refresh()
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={category?.name}
          required
          disabled={!isOwner}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="basePrice">Base price</Label>
        <Input
          id="basePrice"
          name="basePrice"
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={category?.basePrice}
          required
          disabled={!isOwner}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="ownerCutAmount">Owner cut</Label>
        <Input
          id="ownerCutAmount"
          name="ownerCutAmount"
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={category?.ownerCutAmount}
          required
          disabled={!isOwner}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="workerDefaultShare">Worker share</Label>
        <Input
          id="workerDefaultShare"
          name="workerDefaultShare"
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={category?.workerDefaultShare}
          required
          disabled={!isOwner}
        />
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
      {isOwner ? (
        <div className="flex gap-2">
          <Button type="submit" className="min-h-12 flex-1">
            {isNew ? "Add category" : "Save"}
          </Button>
          {category ? (
            <Button
              type="button"
              variant="secondary"
              className="min-h-12"
              onClick={async () => {
                const result = await deleteCategory(category.id)
                if (!result.ok) {
                  setMessage(result.error)
                  return
                }
                router.push("/dashboard/settings/categories")
                router.refresh()
              }}
            >
              Remove
            </Button>
          ) : null}
        </div>
      ) : null}
    </form>
  )
}
