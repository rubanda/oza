import Link from "next/link"

import { OzaLogo } from "@/components/oza-logo"
import { ThemeToggle } from "@/components/theme-toggle"

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-background font-sans text-foreground">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/95 pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="Oza home" className="flex min-h-12 items-center">
            <OzaLogo priority className="h-7" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex min-h-12 items-center bg-secondary px-3 text-sm text-secondary-foreground"
            >
              Home
            </Link>
          </div>
        </div>
      </header>

      <main className="flex min-h-dvh flex-col pt-[calc(4rem+env(safe-area-inset-top,0px))] pb-[env(safe-area-inset-bottom,0px)]">
        <div className="mx-auto flex w-full max-w-7xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
          {children}
        </div>
      </main>
    </div>
  )
}
