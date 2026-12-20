"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ClipboardList,
  FileBarChart,
  MoreHorizontal,
  PlusCircle,
  Settings,
  Users,
  Wrench,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

import { OzaLogo } from "@/components/oza-logo"

const links = [
  { href: "/dashboard/new", label: "New Wash", icon: PlusCircle },
  { href: "/dashboard/queue", label: "Queue", icon: ClipboardList },
  { href: "/dashboard/workers", label: "Workers", icon: Users },
  { href: "/dashboard/report", label: "Report", icon: FileBarChart },
]

export function DashboardNav({
  carWashName,
  isOwner,
}: {
  carWashName: string
  isOwner: boolean
}) {
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreActive =
    pathname.startsWith("/dashboard/equipment") ||
    pathname.startsWith("/dashboard/settings")

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-border bg-background pt-[env(safe-area-inset-top,0px)] md:flex md:flex-col">
        <div className="border-b border-border px-5 py-5">
          <OzaLogo className="h-7" />
          <p className="mt-2 text-sm text-muted-foreground">{carWashName}</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {links.map((link) => {
            const active = pathname === link.href
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex min-h-12 items-center gap-3 px-3 text-sm font-medium",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-secondary"
                )}
              >
                <Icon className="size-5" />
                {link.label}
              </Link>
            )
          })}
          <Link
            href="/dashboard/equipment"
            className={cn(
              "flex min-h-12 items-center gap-3 px-3 text-sm font-medium",
              pathname === "/dashboard/equipment"
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-secondary"
            )}
          >
            <Wrench className="size-5" />
            Equipment
          </Link>
          {isOwner ? (
            <Link
              href="/dashboard/settings"
              className={cn(
                "flex min-h-12 items-center gap-3 px-3 text-sm font-medium",
                pathname.startsWith("/dashboard/settings")
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-secondary"
              )}
            >
              <Settings className="size-5" />
              Settings
            </Link>
          ) : null}
        </nav>
      </aside>

      {moreOpen ? (
        <button
          type="button"
          aria-label="Close more menu"
          className="fixed inset-0 z-30 bg-foreground/20 md:hidden"
          onClick={() => setMoreOpen(false)}
        />
      ) : null}

      {moreOpen ? (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-40 border-t border-border bg-background p-3 md:hidden">
          <Link
            href="/dashboard/equipment"
            className="flex min-h-12 items-center gap-3 px-3 text-sm font-medium"
            onClick={() => setMoreOpen(false)}
          >
            <Wrench className="size-5" />
            Equipment
          </Link>
          {isOwner ? (
            <Link
              href="/dashboard/settings"
              className="flex min-h-12 items-center gap-3 px-3 text-sm font-medium"
              onClick={() => setMoreOpen(false)}
            >
              <Settings className="size-5" />
              Settings
            </Link>
          ) : null}
        </div>
      ) : null}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] md:hidden">
        <div className="grid grid-cols-5">
          {links.map((link) => {
            const active = pathname === link.href
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                )}
              >
                <Icon className="size-5" />
                {link.label}
              </Link>
            )
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((open) => !open)}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium",
              moreActive || moreOpen
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            )}
          >
            <MoreHorizontal className="size-5" />
            More
          </button>
        </div>
      </nav>
    </>
  )
}
