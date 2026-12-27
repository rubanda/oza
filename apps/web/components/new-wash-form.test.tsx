/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
const createWashJob = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/wash-jobs", () => ({
  createWashJob: (...args: unknown[]) => createWashJob(...args),
  searchVehiclesByPlate: vi.fn().mockResolvedValue([]),
}))

import { NewWashForm } from "./new-wash-form"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("NewWashForm", () => {
  it("does not trigger a duplicate client refresh after starting a wash", async () => {
    const user = userEvent.setup()
    createWashJob.mockResolvedValue({
      ok: true,
      data: { washJobId: "job-1", plate: "QA4TEST" },
    })

    render(
      <NewWashForm
        categories={[
          {
            id: "cat-1",
            name: "Small Car",
            basePrice: 3000,
            ownerCutAmount: 1500,
            workerDefaultShare: 1500,
            uses: 1,
          },
        ]}
        workers={[
          {
            id: "worker-1",
            name: "Aline Uwase",
            commissionType: "DEFAULT",
            commissionValue: 0,
            activeJobs: 0,
          },
        ]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "QA4TEST")
    await user.click(screen.getByRole("button", { name: /Aline Uwase/ }))
    await user.click(screen.getByRole("button", { name: /Start Wash/ }))

    expect(createWashJob).toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.getByText("QA4TEST is in the queue.")).toBeTruthy()
  })
})
