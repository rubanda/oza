"use client"

import { useState } from "react"
import Link from "next/link"

import { cn } from "@workspace/ui/lib/utils"

import { OzaLogo } from "@/components/oza-logo"
import { ThemeToggle } from "@/components/theme-toggle"

const links = [
  { href: "#product", label: "Product" },
  { href: "#workflow", label: "Workflow" },
  { href: "#roles", label: "Roles" },
  { href: "#pricing", label: "Pricing" },
]

export function MarketingHeader() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border bg-background">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="Oza home" className="flex items-center">
            <OzaLogo priority className="h-7 sm:h-8" />
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-muted-foreground hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center px-3 text-sm font-medium"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex min-h-12 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              Get started
            </Link>
          </div>

          <div className="flex items-center gap-1 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              className="inline-flex size-12 items-center justify-center rounded-full text-lg text-foreground hover:bg-muted"
              aria-expanded={open}
              aria-controls="marketing-menu"
              onClick={() => setOpen((value) => !value)}
            >
              <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
              {open ? "×" : "☰"}
            </button>
          </div>
        </div>
      </header>

      {open ? (
        <div
          id="marketing-menu"
          className="fixed inset-x-0 top-16 bottom-0 z-50 flex flex-col bg-background px-4 py-6 md:hidden"
        >
          <nav className="flex flex-col gap-2 border-t border-border pt-4">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="flex min-h-12 items-center rounded-xl px-3 text-lg font-medium"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2 pb-4">
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-border bg-card text-sm font-medium"
              onClick={() => setOpen(false)}
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className={cn(
                "inline-flex min-h-12 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground"
              )}
              onClick={() => setOpen(false)}
            >
              Get started
            </Link>
          </div>
        </div>
      ) : null}
    </>
  )
}
