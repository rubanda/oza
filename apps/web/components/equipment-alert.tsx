import Link from "next/link"
import { AlertTriangle, ChevronRight } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

import { statusTextClass } from "@/lib/status"

export function EquipmentAlert({
  items,
}: {
  items: { id: string; name: string }[]
}) {
  if (items.length === 0) return null

  const names = items.map((item) => item.name).join(", ")

  return (
    <Link
      href="/dashboard/equipment"
      className="flex min-h-12 items-center gap-3 bg-card px-3 py-3 text-sm dark:bg-secondary"
    >
      <AlertTriangle
        className={cn("size-4 shrink-0", statusTextClass("danger"))}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        {items.length === 1
          ? `${names} is out of service`
          : `${items.length} items out of service: ${names}`}
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </Link>
  )
}
