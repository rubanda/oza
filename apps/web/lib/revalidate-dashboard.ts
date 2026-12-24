import { revalidatePath, refresh } from "next/cache"

const DASHBOARD_PATHS = [
  "/dashboard/new",
  "/dashboard/queue",
  "/dashboard/workers",
  "/dashboard/report",
  "/dashboard/equipment",
  "/dashboard/profile",
] as const

export function revalidateDashboard() {
  revalidatePath("/dashboard", "layout")
  revalidatePath("/dashboard/settings", "layout")
  for (const path of DASHBOARD_PATHS) {
    revalidatePath(path)
  }
  refresh()
}
