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
  it("labels wash, cleaning, and simonize fields", () => {
    render(<SettingsCategoryForm category={category} isOwner />)

    expect(screen.getByLabelText("Wash price (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Wash owner cut (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Wash worker share (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Cleaning price (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Cleaning owner cut (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Cleaning worker share (RWF)")).toBeTruthy()
    expect(screen.getByLabelText(/Allow Simonize/)).toBeTruthy()
    expect(screen.getAllByText("RWF").length).toBeGreaterThanOrEqual(6)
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
