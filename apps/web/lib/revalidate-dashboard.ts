import { revalidatePath, revalidateTag, refresh, updateTag } from "next/cache"

const DASHBOARD_PATHS = [
  "/dashboard/new",
  "/dashboard/queue",
  "/dashboard/workers",
  "/dashboard/report",
  "/dashboard/equipment",
  "/dashboard/profile",
] as const

export const DASHBOARD_CACHE_TAG = "oza-dashboard"

export function revalidateDashboardCaches() {
  updateTag(DASHBOARD_CACHE_TAG)
  revalidatePath("/dashboard", "layout")
  revalidatePath("/dashboard/settings", "layout")
  for (const path of DASHBOARD_PATHS) {
    revalidatePath(path)
  }
}

export function revalidateDashboard() {
  revalidateDashboardCaches()
  refresh()
}

export function revalidateDashboardAfterWash() {
  revalidateTag(DASHBOARD_CACHE_TAG, "max")
  revalidatePath("/dashboard", "layout")
  revalidatePath("/dashboard/queue")
  revalidatePath("/dashboard/workers")
  revalidatePath("/dashboard/report")
}
