export default function DashboardLoading() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5" aria-busy="true">
      <div className="h-10 w-40 animate-pulse bg-muted" />
      <div className="h-12 animate-pulse bg-muted" />
      <p className="text-sm text-muted-foreground">Loading dashboard…</p>
      <div className="h-28 animate-pulse bg-card dark:bg-secondary" />
      <div className="h-48 animate-pulse bg-card dark:bg-secondary" />
    </div>
  )
}
