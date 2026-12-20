import Link from "next/link"

import { OzaLogo } from "@/components/oza-logo"
import { ThemeToggle } from "@/components/theme-toggle"

export default function NotFound() {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="absolute top-3 right-3">
        <ThemeToggle />
      </div>
      <OzaLogo className="h-10" />
      <h1 className="text-xl font-medium">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        The car wash dashboard and pricing page are linked from the home page.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"
      >
        Back to Oza
      </Link>
    </main>
  )
}
