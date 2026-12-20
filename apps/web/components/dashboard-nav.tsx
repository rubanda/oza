"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ClipboardList,
  FileBarChart,
  PlusCircle,
  Settings,
  Users,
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

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] md:hidden">
        <div className="grid grid-cols-4">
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
        </div>
      </nav>
    </>
  )
}
