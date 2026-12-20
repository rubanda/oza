import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

export function Label({
  className,
  ...props
}: React.ComponentProps<"label">) {
  return (
    <label
      className={cn("text-sm font-medium text-foreground", className)}
      {...props}
    />
  )
}

export const fieldSurface =
  "border-transparent bg-card dark:bg-secondary"

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "min-h-12 w-full rounded-none border px-3 text-base text-foreground outline-none transition focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-foreground/15 disabled:opacity-50",
        fieldSurface,
        className
      )}
      {...props}
    />
  )
}

export function Textarea({
  className,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full rounded-none border px-3 py-3 text-base text-foreground outline-none transition focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-foreground/15",
        fieldSurface,
        className
      )}
      {...props}
    />
  )
}

export function Select({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "min-h-12 w-full rounded-none border px-3 text-base text-foreground outline-none transition focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-foreground/15",
        fieldSurface,
        className
      )}
      {...props}
    />
  )
}

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-none bg-card p-4 shadow-none dark:bg-secondary",
        className
      )}
      {...props}
    />
  )
}

export function Badge({
  className,
  tone = "muted",
  ...props
}: React.ComponentProps<"span"> & { tone?: "muted" | "accent" | "strong" }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-none px-2.5 text-xs font-medium",
        tone === "accent" && "bg-primary text-primary-foreground",
        tone === "strong" && "bg-foreground text-background",
        tone === "muted" && "bg-secondary text-secondary-foreground",
        className
      )}
      {...props}
    />
  )
}
