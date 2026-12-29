import Link from "next/link"
import type { Metadata } from "next"

import { OzaReportDemo } from "@workspace/ui/components/ozaComponentDemo"

import { DotWave } from "@/components/dot-wave"
import { MarketingHeader } from "@/components/marketing-header"
import { OzaLogo } from "@/components/oza-logo"
import { MONTHLY_PRICE_RWF } from "@/lib/constants"
import { formatRwf } from "@/lib/money"

export const metadata: Metadata = {
  title: {
    absolute: "Oza — Car wash management for Rwanda",
  },
  description:
    "Log washes, track cash and mobile money, settle workers, and close the day. Oza is 15,000 RWF per month.",
}

const products = [
  {
    name: "LOG",
    category: "Washes",
    body: "Enter the plate, choose the vehicle, and assign the worker. Price and shares stay on the job.",
  },
  {
    name: "QUEUE",
    category: "Payments",
    body: "See every car still in progress. Mark cash, MoMo, Airtel Money, credit, or unpaid from the floor.",
  },
  {
    name: "CREW",
    category: "Workers",
    body: "Run owner-cut or pay-at-counter. Settle shares, advances, and deductions when the shift ends.",
  },
  {
    name: "CLOSE",
    category: "Reports",
    body: "See cars, cash, mobile money, expenses, and owner profit. Copy a WhatsApp summary for the day.",
  },
]

const workflow = [
  {
    meta: "Payments",
    title: "Cash, MoMo, and Airtel Money in one queue.",
    body: "Every wash keeps the charged amount, even if you change prices later.",
  },
  {
    meta: "Workers",
    title: "Shares stay attached to the wash.",
    body: "Owner-cut and pay-at-counter both settle from the same job record.",
  },
]

const included = [
  "Unlimited washes and workers",
  "Queue, payments, and credit tracking",
  "Worker shares and settlement",
  "Expenses and daily reports",
  "Owner and manager accounts",
  "Home-screen install on Android and iPhone",
]

const faqs = [
  {
    q: "How much does Oza cost?",
    a: "One plan: 15,000 RWF per month for the car wash.",
  },
  {
    q: "Do I need an app store?",
    a: "No. Oza runs in the phone browser and can be added to the home screen.",
  },
  {
    q: "Can a manager use it?",
    a: "Yes. Managers log washes, update the queue, settle workers, and record expenses. Settings stay with the owner.",
  },
]

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm text-black/70">
      <span className="size-3.5 bg-black" aria-hidden="true" />
      {children}
    </p>
  )
}

function Rule() {
  return (
    <div className="relative mt-4 h-px bg-black/10">
      <span className="absolute top-0 left-0 h-px w-3 bg-black" />
    </div>
  )
}

function SquareLink({
  href,
  children,
  tone = "primary",
}: {
  href: string
  children: React.ReactNode
  tone?: "primary" | "secondary" | "ghost"
}) {
  const styles = {
    primary: "bg-black text-white",
    secondary: "bg-[#e0e1e2] text-black",
    ghost: "border border-[#e0e1e2] bg-transparent text-black/70",
  } as const

  return (
    <Link
      href={href}
      className={`inline-flex min-h-10 items-center px-3 text-sm ${styles[tone]}`}
    >
      {children}
      <span aria-hidden="true" className="ml-1">
        ›
      </span>
    </Link>
  )
}

export default function MarketingPage() {
  return (
    <div className="marketing-site min-h-svh bg-[#f4f5f6] font-sans text-black">
      <MarketingHeader />

      <main className="pt-16">
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
          <div className="relative pb-2">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[38%] overflow-hidden opacity-85 lg:block">
              <DotWave />
            </div>
            <p className="text-sm text-black/70">Built for the wash floor</p>
            <h1 className="mt-3 max-w-3xl text-[2rem] leading-10 font-medium tracking-tight sm:text-5xl sm:leading-[1.1]">
              Run the car wash
              <br />
              from the phone in your pocket.
            </h1>
          </div>
          <Rule />

          <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <p className="text-lg leading-8 sm:text-xl sm:leading-8">
                Log washes, track cash and mobile money, settle workers, and
                close the day. Every amount stays in RWF.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <SquareLink href="/signup">Start Oza</SquareLink>
                <SquareLink href="#pricing" tone="secondary">
                  See pricing
                </SquareLink>
              </div>
            </div>
            <Link
              href="#pricing"
              className="inline-flex min-h-10 items-center gap-2 border border-[#e0e1e2] bg-white px-3 text-sm"
            >
              <span className="bg-black px-1.5 py-0.5 text-[11px] font-medium text-white">
                PLAN
              </span>
              <span>{formatRwf(MONTHLY_PRICE_RWF)} / month</span>
              <span className="text-black/70">One car wash ›</span>
            </Link>
          </div>

          <div id="demo" className="mt-8 sm:mt-10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-black/60">
              <span className="flex items-center gap-2 font-medium text-black">
                <span className="size-2 bg-black" aria-hidden="true" />
                Interactive demo
              </span>
              <span>
                Simulate a wash or switch views to see how Oza closes the day.
              </span>
            </div>
            <OzaReportDemo logo={<OzaLogo tone="light" className="h-5 self-center" />} />
          </div>

          <div className="mt-8 grid grid-cols-2 border-y border-black/10 sm:mt-10 sm:grid-cols-3 lg:grid-cols-6">
            {["Cash", "MoMo", "Airtel Money", "Credit", "RWF", "WhatsApp"].map(
              (item) => (
                <div
                  key={item}
                  className="border-r border-b border-black/10 px-3 py-5 text-center text-sm text-black/70 even:border-r-0 sm:even:border-r sm:nth-[3n]:border-r-0 lg:border-b-0 lg:nth-[3n]:border-r lg:last:border-r-0"
                >
                  {item}
                </div>
              )
            )}
          </div>
        </section>

        <section
          id="product"
          className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 sm:px-6"
        >
          <SectionLabel>Oza, on the floor</SectionLabel>
          <h2 className="mt-3 text-[2rem] leading-10 font-medium tracking-tight">
            One system. For the whole wash day.
          </h2>
          <Rule />
          <div className="mt-8 grid border border-black/10 bg-white md:grid-cols-2 xl:grid-cols-4">
            {products.map((product) => (
              <article
                key={product.name}
                className="flex min-h-56 flex-col border-black/10 p-5 not-last:border-b md:nth-last-[-n+2]:border-b-0 xl:border-r xl:border-b-0 xl:last:border-r-0 md:odd:border-r"
              >
                <p className="text-sm font-medium">
                  {product.name}
                  <span className="mx-2 text-black/25">|</span>
                  <span className="font-normal text-black/60">
                    {product.category}
                  </span>
                </p>
                <p className="mt-4 text-sm leading-6 text-black/70">
                  {product.body}
                </p>
                <div className="mt-auto pt-6">
                  <SquareLink href="/signup" tone="secondary">
                    Learn more
                  </SquareLink>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          id="workflow"
          className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-24 sm:px-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <SectionLabel>Daily workflow</SectionLabel>
              <h2 className="mt-3 text-[2rem] leading-10 font-medium tracking-tight">
                From the first plate to close.
              </h2>
            </div>
            <SquareLink href="#pricing" tone="ghost">
              See the plan
            </SquareLink>
          </div>
          <Rule />

          <article className="relative mt-8 overflow-hidden bg-black p-6 text-white sm:min-h-64 sm:p-8">
            <div className="absolute inset-y-0 right-0 hidden w-1/2 sm:block">
              <DotWave tone="dark" />
            </div>
            <p className="text-sm text-white/55">Close of day</p>
            <h3 className="mt-4 max-w-md text-2xl font-medium">
              Cars, cash, mobile money, and owner profit in one report.
            </h3>
            <div className="mt-8">
              <SquareLink href="/signup" tone="secondary">
                Open the report
              </SquareLink>
            </div>
            <div className="mt-6 h-24 sm:hidden">
              <DotWave tone="dark" />
            </div>
          </article>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {workflow.map((item) => (
              <article
                key={item.title}
                className="relative min-h-52 overflow-hidden bg-white p-6"
              >
                <div className="pointer-events-none absolute right-0 bottom-0 hidden h-28 w-40 opacity-70 sm:block">
                  <DotWave />
                </div>
                <p className="text-sm text-black/60">{item.meta}</p>
                <h3 className="mt-4 max-w-sm text-xl font-medium">{item.title}</h3>
                <p className="mt-3 max-w-sm text-sm leading-6 text-black/60">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <SectionLabel>Built for Rwanda</SectionLabel>
              <h2 className="mt-3 text-[2rem] leading-10 font-medium tracking-tight">
                The wash day, counted in RWF.
              </h2>
            </div>
            <SquareLink href="/signup" tone="ghost">
              Create an account
            </SquareLink>
          </div>
          <Rule />
          <div className="mt-8 grid border border-black/10 bg-white lg:grid-cols-[1.2fr_1fr]">
            <div className="relative min-h-64 overflow-hidden p-6 sm:p-8">
              <div className="pointer-events-none absolute right-0 bottom-0 hidden h-32 w-56 opacity-80 sm:block">
                <DotWave />
              </div>
              <p className="text-sm font-medium">OZA</p>
              <p className="mt-4 max-w-sm text-sm leading-6 text-black/70">
                Plates are normalized, prices are snapshotted, and “today” follows
                Africa/Kigali. Owners see profit. Managers run the floor.
              </p>
              <div className="relative z-10 mt-8">
                <SquareLink href="/signup">Get started</SquareLink>
              </div>
            </div>
            <dl className="grid border-t border-black/10 sm:grid-cols-3 lg:border-t-0 lg:border-l">
              {[
                ["15,000", "RWF per month"],
                ["6", "Payment statuses"],
                ["2", "Settlement modes"],
              ].map(([value, label]) => (
                <div
                  key={label}
                  className="border-black/10 px-4 py-6 not-last:border-b sm:py-8 sm:not-last:border-r sm:not-last:border-b-0"
                >
                  <dt className="text-2xl font-medium whitespace-nowrap sm:text-3xl">
                    {value}
                  </dt>
                  <dd className="mt-2 text-sm text-black/60">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section
          id="roles"
          className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-24 sm:px-6"
        >
          <SectionLabel>Owners and managers</SectionLabel>
          <h2 className="mt-3 text-[2rem] leading-10 font-medium tracking-tight">
            Oza for the people on the floor.
          </h2>
          <Rule />
          <div className="mt-8 grid md:grid-cols-2">
            <article className="min-h-64 bg-white p-6 sm:p-8">
              <h3 className="text-xl font-medium">Owners</h3>
              <p className="mt-4 max-w-sm text-sm leading-6 text-black/60">
                Set prices, manage workers, void a wash, and see net profit for
                the day.
              </p>
              <div className="mt-8">
                <SquareLink href="/signup" tone="secondary">
                  Start as owner
                </SquareLink>
              </div>
            </article>
            <article className="min-h-64 bg-black p-6 text-white sm:p-8">
              <h3 className="text-xl font-medium">Managers</h3>
              <p className="mt-4 max-w-sm text-sm leading-6 text-white/65">
                Log washes, update payments, settle workers, and record expenses
                without changing car wash settings.
              </p>
              <div className="mt-8">
                <SquareLink href="/login" tone="secondary">
                  Sign in
                </SquareLink>
              </div>
            </article>
          </div>
        </section>

        <section
          id="pricing"
          className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-24 sm:px-6"
        >
          <h2 className="text-[2rem] leading-10 font-medium tracking-tight">
            Choose how to get started.
          </h2>
          <Rule />

          <div className="grid gap-8 border-b border-black/10 py-10 lg:grid-cols-2">
            <div>
              <p className="text-sm text-black/60">Monthly plan</p>
              <h3 className="mt-2 text-4xl font-medium tracking-tight">
                {formatRwf(MONTHLY_PRICE_RWF)}
              </h3>
              <p className="mt-2 text-sm text-black/70">
                15k a month for one car wash. No per-wash fee.
              </p>
              <div className="mt-5">
                <SquareLink href="/signup">Create account</SquareLink>
              </div>
            </div>
            <div>
              <p className="text-sm text-black/70">The monthly plan includes:</p>
              <ul className="mt-3 space-y-2 text-sm">
                {included.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid gap-8 py-10 lg:grid-cols-2">
            <div>
              <h3 className="text-lg font-medium">Already running a wash?</h3>
              <p className="mt-2 text-sm text-black/70">
                Sign in to open the queue, workers, and the day report.
              </p>
              <div className="mt-5">
                <SquareLink href="/login" tone="secondary">
                  Sign in
                </SquareLink>
              </div>
            </div>
            <div id="faq">
              <p className="text-sm text-black/70">Questions</p>
              <dl className="mt-3 space-y-4">
                {faqs.map((item) => (
                  <div key={item.q}>
                    <dt className="text-sm font-medium">{item.q}</dt>
                    <dd className="mt-1 text-sm text-black/70">{item.a}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <div className="h-36 overflow-hidden">
          <DotWave />
        </div>
      </main>

      <footer className="border-t border-black/10">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.2fr_1fr_1fr_1fr]">
          <div>
            <OzaLogo tone="light" className="h-7" />
            <p className="mt-3 max-w-xs text-sm text-black/70">
              Car wash management for Rwanda.
            </p>
          </div>
          <div>
            <p className="text-sm font-medium">Product</p>
            <ul className="mt-3 space-y-2 text-sm text-black/70">
              <li>
                <a href="#product">Washes</a>
              </li>
              <li>
                <a href="#workflow">Queue</a>
              </li>
              <li>
                <a href="#roles">Workers</a>
              </li>
              <li>
                <a href="#pricing">Pricing</a>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-medium">Account</p>
            <ul className="mt-3 space-y-2 text-sm text-black/70">
              <li>
                <Link href="/login">Sign in</Link>
              </li>
              <li>
                <Link href="/signup">Create account</Link>
              </li>
              <li>
                <a href="#faq">Questions</a>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-medium">Plan</p>
            <p className="mt-3 text-sm text-black/70">
              {formatRwf(MONTHLY_PRICE_RWF)} / month
            </p>
          </div>
        </div>
        <div className="mx-auto flex max-w-7xl flex-col gap-2 border-t border-black/10 px-4 py-5 text-sm text-black/45 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© 2026 Oza</p>
          <p>Kigali · RWF</p>
        </div>
      </footer>
    </div>
  )
}
