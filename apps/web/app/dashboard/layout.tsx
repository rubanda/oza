import Link from "next/link"

import { DashboardNav } from "@/components/dashboard-nav"
import { OzaLogo } from "@/components/oza-logo"
import { SignOutButton } from "@/components/sign-out-button"
import { ThemeToggle } from "@/components/theme-toggle"
import { getCarWash } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { carWashId, isOwner } = await requireCarWashSession()
  const carWash = await getCarWash(carWashId)

  return (
    <div className="flex min-h-dvh bg-background font-sans">
      <DashboardNav
        carWashName={carWash?.name ?? "Oza"}
        isOwner={isOwner}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 pt-[env(safe-area-inset-top,0px)]">
          <div className="flex min-h-16 items-center justify-between px-4 md:px-6">
            <div>
              <OzaLogo className="h-6 md:hidden" />
              <p className="hidden text-sm text-muted-foreground md:block">
                {carWash?.location || "Rwanda"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              {isOwner ? (
                <Link
                  href="/dashboard/settings"
                  className="inline-flex min-h-12 items-center bg-secondary px-3 text-sm font-medium"
                >
                  Settings
                </Link>
              ) : null}
              <SignOutButton />
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:px-6 md:pb-8">{children}</main>
      </div>
    </div>
  )
}
