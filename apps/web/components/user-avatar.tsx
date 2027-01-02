import { cn } from "@workspace/ui/lib/utils"

export function UserAvatar({
  name,
  image,
  className,
}: {
  name: string
  image?: string | null
  className?: string
}) {
  const initial = (name.trim()[0] ?? "O").toUpperCase()

  if (image) {
    return (
      // Profile photos are hosted URLs, with legacy data URLs still displayable.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        className={cn("size-8 shrink-0 rounded-full object-cover", className)}
      />
    )
  }

  return (
    <div
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background",
        className
      )}
    >
      {initial}
    </div>
  )
}
