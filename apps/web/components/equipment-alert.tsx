import Link from "next/link"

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
      className="flex min-h-12 items-center justify-between gap-3 bg-foreground px-3 py-3 text-sm text-background"
    >
      <span>
        {items.length === 1
          ? `${names} is out of service.`
          : `${items.length} items out of service: ${names}.`}
      </span>
      <span aria-hidden="true">›</span>
    </Link>
  )
}
