/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

const saveCategory = vi.fn()
const deleteCategory = vi.fn()
const refresh = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/settings", () => ({
  saveCategory: (...args: unknown[]) => saveCategory(...args),
  deleteCategory: (...args: unknown[]) => deleteCategory(...args),
}))

import { SettingsCategoryForm } from "./settings-category-form"
import {
  CATEGORY_SPLIT_MESSAGE,
  CLEANING_SPLIT_MESSAGE,
} from "@/lib/category-pricing"

const category = {
  id: "cat-1",
  name: "Small Car",
  basePrice: 4000,
  ownerCutAmount: 2000,
  workerDefaultShare: 2000,
  cleaningPrice: 3000,
  cleaningOwnerCut: 1500,
  cleaningWorkerShare: 1500,
  allowsSimonize: true,
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("SettingsCategoryForm", () => {
  it("keeps the form simple without extra metadata fields", () => {
    render(
      <SettingsCategoryForm
        category={{
          ...category,
          make: "Toyota",
          model: "Corolla",
          sizeCategory: "SMALL",
          typicalCapacityOrBody: "Sedan / Hatchback",
          vehicleType: "Passenger Car",
        }}
        isOwner
      />
    )

    expect(screen.queryByLabelText("Size category")).toBeNull()
    expect(screen.queryByLabelText("Make")).toBeNull()
    expect(screen.queryByLabelText("Model")).toBeNull()
    expect(screen.queryByLabelText("Typical capacity or body")).toBeNull()
    expect(screen.queryByLabelText("Vehicle type")).toBeNull()
    expect(screen.getByLabelText("Name")).toBeTruthy()
    expect(screen.getByLabelText("Wash price (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Wash owner cut (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Wash worker share (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Cleaning price (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Cleaning owner cut (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Cleaning worker share (RWF)")).toBeTruthy()
    expect(screen.getByLabelText(/Allow Simonize/)).toBeTruthy()
    expect(screen.getAllByText("RWF").length).toBeGreaterThanOrEqual(6)
  })

  it("shows similar vehicles when adding a new car and copies their prices and size", async () => {
    const user = userEvent.setup()
    saveCategory.mockResolvedValue({ ok: true })
    render(
      <SettingsCategoryForm
        isOwner
        existingCategories={[
          {
            id: "suv-1",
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
            id: "truck-1",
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
        ]}
      />
    )

    await user.type(screen.getByLabelText("Name"), "Toyota Fortuner")
    expect(screen.getByText("Similar vehicles")).toBeTruthy()
    expect(screen.getByText("Toyota RAV4")).toBeTruthy()
    expect(screen.queryByText("Sinotruk HOWO 6x4 Tipper")).toBeNull()

    await user.click(screen.getByRole("button", { name: "Use prices" }))
    expect(
      (screen.getByLabelText("Wash price (RWF)") as HTMLInputElement).value
    ).toBe("5000")
    expect(
      (screen.getByLabelText("Cleaning price (RWF)") as HTMLInputElement).value
    ).toBe("4000")

    await user.click(screen.getByRole("button", { name: "Add category" }))

    expect(saveCategory).toHaveBeenCalledWith({
      name: "Toyota Fortuner",
      sizeCategory: "MIDDLE",
      basePrice: 5000,
      ownerCutAmount: 2500,
      workerDefaultShare: 2500,
      cleaningPrice: 4000,
      cleaningOwnerCut: 2000,
      cleaningWorkerShare: 2000,
      allowsSimonize: true,
    })
  })

  it("omits metadata fields when editing an existing vehicle so DB metadata is preserved", async () => {
    const user = userEvent.setup()
    saveCategory.mockResolvedValue({ ok: true })
    render(
      <SettingsCategoryForm
        category={{
          ...category,
          make: "Toyota",
          model: "Corolla",
          sizeCategory: "SMALL",
          typicalCapacityOrBody: "Sedan / Hatchback",
          vehicleType: "Passenger Car",
        }}
        isOwner
      />
    )

    await user.click(screen.getByRole("button", { name: "Save" }))

    expect(saveCategory).toHaveBeenCalledWith({
      id: "cat-1",
      name: "Small Car",
      basePrice: 4000,
      ownerCutAmount: 2000,
      workerDefaultShare: 2000,
      cleaningPrice: 3000,
      cleaningOwnerCut: 1500,
      cleaningWorkerShare: 1500,
      allowsSimonize: true,
    })
  })

  it("blocks submit when wash split does not equal wash price", async () => {
    const user = userEvent.setup()
    render(<SettingsCategoryForm category={category} isOwner />)

    const ownerCut = screen.getByLabelText("Wash owner cut (RWF)")
    await user.clear(ownerCut)
    await user.type(ownerCut, "1000")

    expect(screen.getByRole("alert").textContent).toBe(CATEGORY_SPLIT_MESSAGE)
    expect(
      (screen.getByRole("button", { name: "Save" }) as HTMLButtonElement)
        .disabled
    ).toBe(true)
    expect(saveCategory).not.toHaveBeenCalled()
  })

  it("blocks submit when cleaning split does not equal cleaning price", async () => {
    const user = userEvent.setup()
    render(<SettingsCategoryForm category={category} isOwner />)

    const cleaningOwnerCut = screen.getByLabelText("Cleaning owner cut (RWF)")
    await user.clear(cleaningOwnerCut)
    await user.type(cleaningOwnerCut, "1000")

    expect(screen.getByRole("alert").textContent).toBe(CLEANING_SPLIT_MESSAGE)
    expect(
      (screen.getByRole("button", { name: "Save" }) as HTMLButtonElement)
        .disabled
    ).toBe(true)
    expect(saveCategory).not.toHaveBeenCalled()
  })

  it("asks for confirmation before removing a category", async () => {
    const user = userEvent.setup()
    deleteCategory.mockResolvedValue({ ok: true })
    render(<SettingsCategoryForm category={category} isOwner />)

    await user.click(screen.getByRole("button", { name: "Remove" }))
    expect(deleteCategory).not.toHaveBeenCalled()
    expect(
      screen.getByRole("alertdialog", { name: "Remove this category?" })
    ).toBeTruthy()

    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(deleteCategory).not.toHaveBeenCalled()
  })
})
