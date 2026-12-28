"use client"

import * as React from "react"
import { Eye, EyeOff } from "lucide-react"

import { statusBadgeClass, type StatusTone } from "@workspace/ui/lib/status"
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

export const fieldSurface = "border-foreground/20 bg-background"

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

export function PasswordInput({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  const [visible, setVisible] = React.useState(false)

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("pr-12", className)}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center text-muted-foreground outline-none transition hover:text-foreground focus-visible:text-foreground"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={props.id}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? (
          <EyeOff className="size-5" aria-hidden="true" />
        ) : (
          <Eye className="size-5" aria-hidden="true" />
        )}
      </button>
    </div>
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
        "min-h-12 w-full rounded-none border px-3 text-base text-foreground outline-none transition focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-foreground/15 disabled:opacity-50",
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
}: React.ComponentProps<"span"> & {
  tone?: "muted" | "accent" | "strong" | StatusTone
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-none px-2.5 text-xs font-medium",
        tone === "accent" && "bg-primary text-primary-foreground",
        tone === "strong" && "bg-foreground text-background",
        tone === "muted" && "bg-secondary text-secondary-foreground",
        (tone === "warning" ||
          tone === "progress" ||
          tone === "positive" ||
          tone === "danger" ||
          tone === "neutral") &&
          statusBadgeClass(tone),
        className
      )}
      {...props}
    />
  )
}
