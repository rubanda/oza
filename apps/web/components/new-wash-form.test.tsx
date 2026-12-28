/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const refresh = vi.fn()
const prefetch = vi.fn()
const createWashJob = vi.fn()
const fetchMock = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    prefetch,
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/wash-jobs", () => ({
  createWashJob: (...args: unknown[]) => createWashJob(...args),
}))

import { NewWashForm } from "./new-wash-form"

const baseWorker = {
  id: "worker-1",
  name: "Aline Uwase",
  commissionType: "DEFAULT" as const,
  commissionValue: 0,
  activeJobs: 0,
}

const smallCar = {
  id: "cat-1",
  name: "Small Car",
  basePrice: 4000,
  ownerCutAmount: 2000,
  workerDefaultShare: 2000,
  cleaningPrice: 3000,
  cleaningOwnerCut: 1500,
  cleaningWorkerShare: 1500,
  allowsSimonize: true,
  uses: 5,
}

const bigTruck = {
  id: "cat-2",
  name: "Big Truck",
  basePrice: 8000,
  ownerCutAmount: 4000,
  workerDefaultShare: 4000,
  cleaningPrice: 6000,
  cleaningOwnerCut: 3000,
  cleaningWorkerShare: 3000,
  allowsSimonize: false,
  uses: 2,
}

beforeEach(() => {
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => [],
  })
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function waitForPlateLookup() {
  await waitFor(() => {
    expect(screen.queryByText("Looking up plate…")).toBeNull()
  })
}

describe("NewWashForm", () => {
  it("starts a wash without waiting on a dashboard-wide revalidation", async () => {
    const user = userEvent.setup()
    const toastSuccess = vi.spyOn(toast, "success")
    createWashJob.mockResolvedValue({
      ok: true,
      data: { washJobId: "job-1", plate: "QA4TEST" },
    })

    render(
      <NewWashForm
        categories={[smallCar]}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "QA4TEST")
    await waitForPlateLookup()
    await user.click(screen.getByRole("button", { name: /Aline Uwase/ }))
    await user.click(screen.getByRole("button", { name: /Start Wash/ }))

    expect(createWashJob).toHaveBeenCalled()
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(prefetch).toHaveBeenCalledWith("/dashboard/queue")
    expect(screen.getByText("QA4TEST is in the queue.")).toBeTruthy()
    expect(toastSuccess).toHaveBeenCalledWith(
      "QA4TEST added to queue",
      expect.objectContaining({
        description: "Open Queue to mark it done or record payment.",
      })
    )
  })

  it("defaults to Wash and switches price when selecting Cleaning", async () => {
    const user = userEvent.setup()
    createWashJob.mockResolvedValue({
      ok: true,
      data: { washJobId: "job-2", plate: "RAB100A" },
    })

    render(
      <NewWashForm
        categories={[smallCar]}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAB100A")
    await waitForPlateLookup()
    expect(
      screen.getByRole("button", { name: /Start Wash · 4,000 RWF/ })
    ).toBeTruthy()

    await user.click(screen.getByRole("radio", { name: /Cleaning/ }))
    expect(
      screen.getByRole("button", { name: /Start Wash · 3,000 RWF/ })
    ).toBeTruthy()

    await user.click(screen.getByRole("button", { name: /Aline Uwase/ }))
    await user.click(
      screen.getByRole("button", { name: /Start Wash · 3,000 RWF/ })
    )

    expect(createWashJob).toHaveBeenCalledWith(
      expect.objectContaining({
        serviceType: "CLEANING",
        simonize: false,
        chargedAmount: 3000,
        ownerExpectedCut: 1500,
        workerShares: [{ workerId: "worker-1", shareAmount: 1500 }],
      })
    )
  })

  it("expands inline worker share editor on Simonize and recalculates owner cut", async () => {
    const user = userEvent.setup()
    createWashJob.mockResolvedValue({
      ok: true,
      data: { washJobId: "job-3", plate: "RAC200B" },
    })

    render(
      <NewWashForm
        categories={[smallCar, bigTruck]}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAC200B")
    await waitForPlateLookup()
    await user.click(screen.getByRole("switch", { name: /Add Simonize/ }))

    expect(
      screen.getByRole("button", { name: /Start Wash · 5,000 RWF/ })
    ).toBeTruthy()

    const workerShareInput = screen.getByLabelText("Worker share (RWF)")
    await user.clear(workerShareInput)
    await user.type(workerShareInput, "2200")

    expect(screen.getByText("Owner's cut: 2,800 RWF")).toBeTruthy()

    await user.click(screen.getByRole("button", { name: /Aline Uwase/ }))
    await user.click(
      screen.getByRole("button", { name: /Start Wash · 5,000 RWF/ })
    )

    expect(createWashJob).toHaveBeenCalledWith(
      expect.objectContaining({
        serviceType: "WASH",
        simonize: true,
        chargedAmount: 5000,
        ownerExpectedCut: 2800,
        workerShares: [{ workerId: "worker-1", shareAmount: 2200 }],
      })
    )
  })

  it("hides and unchecks Simonize when switching to a truck", async () => {
    const user = userEvent.setup()

    render(
      <NewWashForm
        categories={[smallCar, bigTruck]}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAD300C")
    await waitForPlateLookup()
    await user.click(screen.getByRole("switch", { name: /Add Simonize/ }))
    expect(
      screen.getByRole("button", { name: /Start Wash · 5,000 RWF/ })
    ).toBeTruthy()

    await user.click(screen.getByRole("radio", { name: /Big Truck/ }))
    expect(screen.queryByRole("switch", { name: /Add Simonize/ })).toBeNull()
    expect(
      screen.getByRole("button", { name: /Start Wash · 8,000 RWF/ })
    ).toBeTruthy()
  })

  it("supports searching vehicles in the More vehicles sheet when there are more than 6", async () => {
    const user = userEvent.setup()
    const models = [
      { ...smallCar, id: "m1", name: "Prius", uses: 10 },
      { ...smallCar, id: "m2", name: "RAV4", uses: 9 },
      { ...smallCar, id: "m3", name: "Sorento", uses: 8 },
      { ...smallCar, id: "m4", name: "Hyundai", uses: 7 },
      { ...smallCar, id: "m5", name: "Corolla", uses: 6 },
      { ...smallCar, id: "m6", name: "Hilux", uses: 5 },
      { ...bigTruck, id: "m7", name: "Fuso Truck", uses: 1 },
    ]

    render(
      <NewWashForm
        categories={models}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAE400D")
    await waitForPlateLookup()
    await user.click(screen.getByRole("button", { name: /More \(4\)/ }))

    const dialog = screen.getByRole("dialog", { name: "Vehicle" })
    const search = within(dialog).getByPlaceholderText("Search 7 vehicles...")
    await user.type(search, "Hyundai")

    expect(within(dialog).getByRole("button", { name: /Hyundai/ })).toBeTruthy()
    expect(
      within(dialog).queryByRole("button", { name: /Fuso Truck/ })
    ).toBeNull()
  })

  it("lets Customize pricing adjust charged amount and worker share in PAY_AT_COUNTER mode", async () => {
    const user = userEvent.setup()
    createWashJob.mockResolvedValue({
      ok: true,
      data: { washJobId: "job-4", plate: "RAF500E" },
    })

    render(
      <NewWashForm
        categories={[smallCar]}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAF500E")
    await waitForPlateLookup()
    await user.click(screen.getByRole("button", { name: /Customize/ }))

    const charged = screen.getByLabelText("Charged amount (RWF)")
    const workerShare = screen.getByLabelText("Worker share (RWF)")
    await user.clear(charged)
    await user.type(charged, "6000")
    await user.clear(workerShare)
    await user.type(workerShare, "2500")

    expect(screen.getByText("Owner's cut: 3,500 RWF")).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Apply" }))

    await user.click(screen.getByRole("button", { name: /Aline Uwase/ }))
    await user.click(
      screen.getByRole("button", { name: /Start Wash · 6,000 RWF/ })
    )

    expect(createWashJob).toHaveBeenCalledWith(
      expect.objectContaining({
        chargedAmount: 6000,
        ownerExpectedCut: 3500,
        workerShares: [{ workerId: "worker-1", shareAmount: 2500 }],
      })
    )
  })

  it("applies a typed known plate without requiring an autocomplete click", async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => [
        {
          id: "veh-1",
          plate: "RAB127V",
          categoryId: "cat-2",
          visitCount: 3,
          categoryName: "Big Truck",
        },
      ],
    })

    render(
      <NewWashForm
        categories={[smallCar, bigTruck]}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAB127V")

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Start Wash · 8,000 RWF/ })
      ).toBeTruthy()
    })
    expect(screen.getByText("Returning car · 3 previous visits")).toBeTruthy()
    expect(screen.queryByRole("switch", { name: /Add Simonize/ })).toBeNull()
  })
})
