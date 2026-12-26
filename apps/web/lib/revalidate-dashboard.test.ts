import { beforeEach, describe, expect, it, vi } from "vitest"

const revalidatePath = vi.fn()
const refresh = vi.fn()

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
  refresh: () => refresh(),
}))

import { revalidateDashboard } from "./revalidate-dashboard"

describe("revalidateDashboard", () => {
  beforeEach(() => {
    revalidatePath.mockClear()
    refresh.mockClear()
  })

  it("revalidates the dashboard layout, pages, and current route", () => {
    revalidateDashboard()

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
})
