import { cn } from "@workspace/ui/lib/utils"

export function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <p className={cn("flex items-center gap-2 text-sm text-muted-foreground", className)}>
      <span className="size-3.5 bg-foreground" aria-hidden="true" />
      {children}
    </p>
  )
}

export function Rule({ className }: { className?: string }) {
  return (
    <div className={cn("relative mt-4 h-px bg-border", className)}>
      <span className="absolute top-0 left-0 h-px w-3 bg-foreground" />
    </div>
  )
}

export function PageHeader({
  label,
  title,
  description,
  action,
}: {
  label: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div>
      <SectionLabel>{label}</SectionLabel>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-[1.75rem] leading-9 font-medium tracking-tight sm:text-[2rem] sm:leading-10">
          {title}
        </h1>
        {action}
      </div>
      {description ? (
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      ) : null}
      <Rule />
    </div>
  )
}
