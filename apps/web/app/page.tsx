import Link from "next/link"
import type { Metadata } from "next"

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
    title: "Log a wash in seconds",
    body: "Enter the plate, choose the vehicle, and assign the worker. Price and shares stay on the job.",
  },
  {
    title: "Queue and payments",
    body: "See every car still in progress. Mark cash, MoMo, Airtel Money, credit, or unpaid from the floor.",
  },
  {
    title: "Worker settlement",
    body: "Run owner-cut or pay-at-counter. Settle shares, advances, and deductions when the shift ends.",
  },
  {
    title: "Close the day",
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

export default function MarketingPage() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <MarketingHeader />

      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-24">
          <div>
            <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
              Car wash management for Rwanda
            </p>
            <h1 className="font-heading mt-4 max-w-xl text-4xl font-semibold tracking-tight sm:text-5xl">
              Run the wash from the phone in your pocket.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Log washes, track cash and mobile money, settle workers, and close
              the day. Every amount stays in RWF.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
              >
                Start for {formatRwf(MONTHLY_PRICE_RWF)} / month
              </Link>
              <a
                href="#pricing"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-border bg-card px-6 text-sm font-medium"
              >
                See pricing
              </a>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <OzaLogo className="h-6" />
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
                Today
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              {[
                ["Cars washed", "18"],
                ["Cash", "42,000 RWF"],
                ["MoMo + Airtel", "31,000 RWF"],
                ["Still in queue", "3"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-muted px-4 py-3">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 rounded-2xl border border-border px-4 py-3">
              <p className="text-sm font-medium">RAA 123 A · SUV</p>
              <p className="mt-1 text-sm text-muted-foreground">
                In progress · Pay at counter · Jean
              </p>
            </div>
          </div>
        </section>

        <section
          id="product"
          className="scroll-mt-24 border-y border-border bg-card"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="font-heading text-3xl font-semibold tracking-tight">
              One system for the whole wash day.
            </h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Owners and managers share one queue. Each wash keeps the plate,
              price, and worker share even if you change prices later.
            </p>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {products.map((product) => (
                <article
                  key={product.title}
                  className="rounded-3xl border border-border bg-background p-6"
                >
                  <h3 className="text-lg font-semibold">{product.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {product.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="workflow"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6"
        >
          <h2 className="font-heading text-3xl font-semibold tracking-tight">
            From the first plate to close.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {workflow.map((item) => (
              <article
                key={item.title}
                className="rounded-3xl border border-border bg-card p-6"
              >
                <p className="text-sm text-muted-foreground">{item.meta}</p>
                <h3 className="mt-3 text-xl font-semibold">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="font-heading text-3xl font-semibold tracking-tight">
              The wash day, counted in RWF.
            </h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Plates are normalized, prices are snapshotted, and today follows
              Africa/Kigali. Owners see profit. Managers run the floor.
            </p>
            <dl className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                ["15,000", "RWF per month"],
                ["6", "Payment statuses"],
                ["2", "Settlement modes"],
              ].map(([value, label]) => (
                <div
                  key={label}
                  className="rounded-3xl border border-border bg-background px-5 py-6"
                >
                  <dt className="font-heading text-3xl font-semibold">{value}</dt>
                  <dd className="mt-2 text-sm text-muted-foreground">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section
          id="roles"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6"
        >
          <h2 className="font-heading text-3xl font-semibold tracking-tight">
            Built for owners and managers.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <article className="rounded-3xl border border-border bg-card p-6">
              <h3 className="text-xl font-semibold">Owners</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Set prices, manage workers, void a wash, and see net profit for
                the day.
              </p>
              <Link
                href="/signup"
                className="mt-6 inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"
              >
                Start as owner
              </Link>
            </article>
            <article className="rounded-3xl border border-border bg-card p-6">
              <h3 className="text-xl font-semibold">Managers</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Log washes, update payments, settle workers, and record expenses
                without changing car wash settings.
              </p>
              <Link
                href="/login"
                className="mt-6 inline-flex min-h-12 items-center rounded-full border border-border bg-background px-5 text-sm font-medium"
              >
                Sign in
              </Link>
            </article>
          </div>
        </section>

        <section
          id="pricing"
          className="scroll-mt-24 border-y border-border bg-card"
        >
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
                Pricing
              </p>
              <h2 className="font-heading mt-3 text-3xl font-semibold tracking-tight">
                One plan for the whole car wash.
              </h2>
              <p className="mt-3 text-muted-foreground">
                15k a month, billed in RWF. No per-wash fee and no separate
                charge for workers or managers.
              </p>
            </div>

            <div className="rounded-3xl bg-foreground p-8 text-background">
              <OzaLogo tone="invert" className="h-8" />
              <p className="mt-8 text-sm text-background/70">Monthly</p>
              <p className="font-heading mt-2 text-5xl font-semibold tracking-tight">
                {formatRwf(MONTHLY_PRICE_RWF)}
              </p>
              <p className="mt-2 text-sm text-background/70">
                15k per month for one car wash
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                {included.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span aria-hidden="true">●</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
              >
                Create your account
              </Link>
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6">
          <h2 className="font-heading text-3xl font-semibold tracking-tight">
            Questions
          </h2>
          <div className="mt-8 divide-y divide-border rounded-3xl border border-border bg-card">
            {faqs.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 text-base font-medium">
                  {item.q}
                  <span className="text-muted-foreground group-open:hidden">
                    +
                  </span>
                  <span className="hidden text-muted-foreground group-open:inline">
                    −
                  </span>
                </summary>
                <p className="pb-2 text-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <OzaLogo className="h-6" />
          <p className="text-sm text-muted-foreground">
            Car wash management for Rwanda · {formatRwf(MONTHLY_PRICE_RWF)} /
            month
          </p>
          <div className="flex gap-4 text-sm font-medium">
            <Link href="/login">Sign in</Link>
            <Link href="/signup">Get started</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
