"use client"

import { useState } from "react"
import Link from "next/link"

import { OzaLogo } from "@/components/oza-logo"

const links = [
  { href: "#product", label: "Product" },
  { href: "#workflow", label: "Workflow" },
  { href: "#roles", label: "Roles" },
  { href: "#pricing", label: "Pricing" },
]

export function MarketingHeader() {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-black/5 bg-[#f4f5f6]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Oza home" className="flex items-center">
          <OzaLogo priority tone="light" className="h-7" />
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-black/60 md:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="hover:text-black">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/login"
            className="inline-flex h-9 items-center bg-[#e0e1e2] px-3 text-sm text-black"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-9 items-center bg-black px-3 text-sm text-white"
          >
            Get started
            <span aria-hidden="true" className="ml-1">
              ›
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/signup"
            className="inline-flex h-10 items-center bg-black px-3 text-sm text-white"
          >
            Get started
          </Link>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center bg-[#e0e1e2] text-lg text-black"
            aria-expanded={open}
            aria-controls="marketing-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
            {open ? "×" : "☰"}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="marketing-menu"
          className="fixed inset-x-0 top-16 bottom-0 z-50 flex flex-col bg-[#f4f5f6] px-4 py-6 md:hidden"
        >
          <nav className="flex flex-col gap-5 border-t border-black/10 pt-6 text-2xl text-black/75">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2 pb-4">
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center justify-center bg-[#e0e1e2] text-sm text-black"
              onClick={() => setOpen(false)}
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex min-h-12 items-center justify-center bg-black text-sm text-white"
              onClick={() => setOpen(false)}
            >
              Get started
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  )
}
