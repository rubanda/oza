import Link from "next/link"

import { AuthShell } from "@/components/auth-shell"
import { OzaLogo } from "@/components/oza-logo"
import { Rule, SectionLabel } from "@/components/site-format"

export default function NotFound() {
  return (
    <AuthShell>
      <div className="w-full max-w-md border border-border bg-card p-6">
        <OzaLogo className="h-8" />
        <div className="mt-6">
          <SectionLabel>Oza</SectionLabel>
          <h1 className="mt-3 text-2xl font-medium tracking-tight">
            Page not found
          </h1>
          <Rule />
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          The car wash dashboard and pricing page are linked from the home page.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-12 items-center bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Back to Oza
          <span aria-hidden="true" className="ml-1">
            ›
          </span>
        </Link>
      </div>
    </AuthShell>
  )
}
