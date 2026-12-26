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
import { CATEGORY_SPLIT_MESSAGE } from "@/lib/category-pricing"

const category = {
  id: "cat-1",
  name: "Small Car",
  basePrice: 3000,
  ownerCutAmount: 1500,
  workerDefaultShare: 1500,
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("SettingsCategoryForm", () => {
  it("labels price fields in RWF", () => {
    render(<SettingsCategoryForm category={category} isOwner />)

    expect(screen.getByLabelText("Base price (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Owner cut (RWF)")).toBeTruthy()
    expect(screen.getByLabelText("Worker share (RWF)")).toBeTruthy()
    expect(screen.getAllByText("RWF").length).toBeGreaterThanOrEqual(3)
  })

  it("blocks submit when owner cut plus worker share does not equal base price", async () => {
    const user = userEvent.setup()
    render(<SettingsCategoryForm category={category} isOwner />)

    const ownerCut = screen.getByLabelText("Owner cut (RWF)")
    await user.clear(ownerCut)
    await user.type(ownerCut, "1000")

    expect(screen.getByRole("alert").textContent).toBe(CATEGORY_SPLIT_MESSAGE)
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
