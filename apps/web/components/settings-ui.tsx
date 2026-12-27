import Link from "next/link"

import { cn } from "@workspace/ui/lib/utils"

export function SettingsBack({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-12 items-center text-sm text-muted-foreground"
    >
      ‹ {label}
    </Link>
  )
}

export function SettingsGroup({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-px bg-background", className)}>
      {children}
    </div>
  )
}

export function SettingsSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
        {title}
      </h2>
      <SettingsGroup>{children}</SettingsGroup>
    </section>
  )
}

export function SettingsLinkRow({
  href,
  title,
  detail,
}: {
  href: string
  title: string
  detail?: string
}) {
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center justify-between gap-3 bg-card px-3 dark:bg-secondary"
    >
      <span className="font-medium">{title}</span>
      <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        {detail ? <span className="truncate">{detail}</span> : null}
        <span aria-hidden="true">›</span>
      </span>
    </Link>
  )
}
