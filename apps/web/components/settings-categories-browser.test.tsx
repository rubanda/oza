/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

const bulkUpdateCategoryPricingBySize = vi.fn()
const refresh = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/settings", () => ({
  bulkUpdateCategoryPricingBySize: (...args: unknown[]) =>
    bulkUpdateCategoryPricingBySize(...args),
}))

import {
  SettingsCategoriesBrowser,
  type CategoryBrowserItem,
} from "./settings-categories-browser"

const items: CategoryBrowserItem[] = [
  {
    id: "cat-1",
    name: "Toyota Corolla",
    make: "Toyota",
    model: "Corolla",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Sedan / Hatchback",
    vehicleType: "Passenger Car",
    basePrice: 4000,
    ownerCutAmount: 2000,
    workerDefaultShare: 2000,
    cleaningPrice: 3000,
    cleaningOwnerCut: 1500,
    cleaningWorkerShare: 1500,
    allowsSimonize: true,
  },
  {
    id: "cat-2",
    name: "Toyota RAV4",
    make: "Toyota",
    model: "RAV4",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
    basePrice: 5000,
    ownerCutAmount: 2500,
    workerDefaultShare: 2500,
    cleaningPrice: 4000,
    cleaningOwnerCut: 2000,
    cleaningWorkerShare: 2000,
    allowsSimonize: true,
  },
  {
    id: "cat-3",
    name: "Sinotruk HOWO 6x4 Tipper",
    make: "Sinotruk",
    model: "HOWO 6x4 Tipper",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "25-30 ton",
    vehicleType: "Heavy Dump / Tipper",
    basePrice: 8000,
    ownerCutAmount: 4000,
    workerDefaultShare: 4000,
    cleaningPrice: 6000,
    cleaningOwnerCut: 3000,
    cleaningWorkerShare: 3000,
    allowsSimonize: false,
  },
]

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("SettingsCategoriesBrowser", () => {
  it("renders clean vehicle rows and still filters by size and hidden metadata search", async () => {
    const user = userEvent.setup()
    render(<SettingsCategoriesBrowser categories={items} isOwner />)

    expect(screen.getByText("Toyota Corolla")).toBeTruthy()
    expect(screen.queryByText("Sedan / Hatchback · Passenger Car")).toBeNull()
    expect(screen.queryByText("25-30 ton · Heavy Dump / Tipper")).toBeNull()

    await user.click(screen.getByRole("tab", { name: "Big (1)" }))
    expect(screen.getByText("Sinotruk HOWO 6x4 Tipper")).toBeTruthy()
    expect(screen.queryByText("Toyota Corolla")).toBeNull()

    await user.click(screen.getByRole("tab", { name: "All (3)" }))
    await user.type(screen.getByLabelText("Search vehicles"), "crossover")
    expect(screen.getByText("Toyota RAV4")).toBeTruthy()
    expect(screen.queryByText("Sinotruk HOWO 6x4 Tipper")).toBeNull()
  })

  it("hides owner actions for managers", () => {
    render(<SettingsCategoriesBrowser categories={items} isOwner={false} />)
    expect(screen.queryByRole("link", { name: "Add category" })).toBeNull()
    expect(
      screen.queryByRole("button", { name: "Update prices by size" })
    ).toBeNull()
  })

  it("validates and submits bulk price updates by size", async () => {
    const user = userEvent.setup()
    bulkUpdateCategoryPricingBySize.mockResolvedValue({
      ok: true,
      data: { updatedCount: 1 },
    })

    render(<SettingsCategoriesBrowser categories={items} isOwner />)

    await user.click(
      screen.getByRole("button", { name: "Update prices by size" })
    )
    const dialog = screen.getByRole("dialog", {
      name: "Update prices by size",
    })

    await user.click(within(dialog).getByRole("button", { name: "Middle (1)" }))
    const washPrice = within(dialog).getByLabelText("Wash price (RWF)")
    const ownerCut = within(dialog).getByLabelText("Wash owner cut (RWF)")
    const workerShare = within(dialog).getByLabelText("Wash worker share (RWF)")

    await user.clear(washPrice)
    await user.type(washPrice, "6000")
    expect(within(dialog).getByRole("alert")).toBeTruthy()

    await user.clear(ownerCut)
    await user.type(ownerCut, "3000")
    await user.clear(workerShare)
    await user.type(workerShare, "3000")

    await user.click(
      within(dialog).getByRole("button", { name: "Update 1 Middle vehicle" })
    )

    expect(bulkUpdateCategoryPricingBySize).toHaveBeenCalledWith({
      sizeCategory: "MIDDLE",
      basePrice: 6000,
      ownerCutAmount: 3000,
      workerDefaultShare: 3000,
      cleaningPrice: 4000,
      cleaningOwnerCut: 2000,
      cleaningWorkerShare: 2000,
    })
    expect(refresh).toHaveBeenCalled()
  })
})
