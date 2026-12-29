import { beforeEach, describe, expect, it, vi } from "vitest"

const revalidatePath = vi.fn()
const refresh = vi.fn()
const updateTag = vi.fn()
const revalidateTag = vi.fn()

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
  refresh: () => refresh(),
  updateTag: (...args: unknown[]) => updateTag(...args),
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
}))

import {
  DASHBOARD_CACHE_TAG,
  revalidateDashboard,
  revalidateDashboardAfterWash,
  revalidateDashboardCaches,
} from "./revalidate-dashboard"

describe("revalidateDashboard", () => {
  beforeEach(() => {
    revalidatePath.mockClear()
    refresh.mockClear()
    updateTag.mockClear()
    revalidateTag.mockClear()
  })

  it("revalidates the dashboard layout, pages, and current route", () => {
    revalidateDashboard()

    expect(updateTag).toHaveBeenCalledWith(DASHBOARD_CACHE_TAG)
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard", "layout")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/settings", "layout")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/new")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/queue")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/workers")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/report")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/equipment")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/profile")
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it("can invalidate cached dashboard data without refreshing the current route", () => {
    revalidateDashboardCaches()

    expect(updateTag).toHaveBeenCalledWith(DASHBOARD_CACHE_TAG)
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/queue")
    expect(refresh).not.toHaveBeenCalled()
  })

  it("marks queue data stale after Start Wash without refreshing New Wash", () => {
    revalidateDashboardAfterWash()

    expect(revalidateTag).toHaveBeenCalledWith(DASHBOARD_CACHE_TAG, "max")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/queue")
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/report")
    expect(refresh).not.toHaveBeenCalled()
    expect(updateTag).not.toHaveBeenCalled()
  })
})
