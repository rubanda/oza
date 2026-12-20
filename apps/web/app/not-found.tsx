import Link from "next/link"

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="font-heading text-3xl font-semibold">Oza</p>
      <h1 className="text-xl font-medium">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Open the login page to enter the car wash dashboard.
      </p>
      <Link
        href="/login"
        className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"
      >
        Go to login
      </Link>
    </main>
  )
}
