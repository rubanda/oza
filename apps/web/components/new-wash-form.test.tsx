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
const quickCreateVehicleCategory = vi.fn()
const fetchMock = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    prefetch,
    push: vi.fn(),
  }),
}))

vi.mock("@/actions/settings", () => ({
  quickCreateVehicleCategory: (...args: unknown[]) =>
    quickCreateVehicleCategory(...args),
}))

vi.mock("@/actions/wash-jobs", () => ({
  createWashJob: (...args: unknown[]) => createWashJob(...args),
  searchVehiclesByPlate: async () => [],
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

async function selectVehicleType(
  user: ReturnType<typeof userEvent.setup>,
  name: RegExp | string = /Small Car/
) {
  await user.click(screen.getByRole("radio", { name }))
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
    await selectVehicleType(user)
    await user.click(screen.getByRole("button", { name: /Aline Uwase/ }))
    await user.click(screen.getByRole("button", { name: /Start Wash/ }))

    expect(createWashJob).toHaveBeenCalled()
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(prefetch).toHaveBeenCalledWith("/dashboard/queue")
    expect(screen.getByText("QA4TEST is in the queue.")).toBeTruthy()
    expect(toastSuccess).toHaveBeenCalledWith(
      "QA4TEST added to queue",
      expect.objectContaining({
        description: "Open Queue to mark it done and record payment.",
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
    await selectVehicleType(user)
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
    await selectVehicleType(user)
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
    await selectVehicleType(user)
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

  it("supports searching vehicles by make, body, type, and size in the More vehicles sheet", async () => {
    const user = userEvent.setup()
    const models = [
      {
        ...smallCar,
        id: "m1",
        name: "Toyota Prius",
        make: "Toyota",
        model: "Prius",
        sizeCategory: "SMALL" as const,
        typicalCapacityOrBody: "Hybrid Hatchback",
        vehicleType: "Passenger Car",
        uses: 10,
      },
      {
        ...smallCar,
        id: "m2",
        name: "Toyota RAV4",
        make: "Toyota",
        model: "RAV4",
        sizeCategory: "MIDDLE" as const,
        typicalCapacityOrBody: "SUV / Crossover",
        vehicleType: "SUV",
        uses: 9,
      },
      {
        ...smallCar,
        id: "m3",
        name: "Kia Sorento",
        make: "Kia",
        model: "Sorento",
        sizeCategory: "MIDDLE" as const,
        typicalCapacityOrBody: "Mid-size SUV",
        vehicleType: "SUV",
        uses: 8,
      },
      {
        ...smallCar,
        id: "m4",
        name: "Hyundai Tucson",
        make: "Hyundai",
        model: "Tucson",
        sizeCategory: "MIDDLE" as const,
        typicalCapacityOrBody: "SUV / Crossover",
        vehicleType: "SUV",
        uses: 7,
      },
      {
        ...smallCar,
        id: "m5",
        name: "Toyota Corolla",
        make: "Toyota",
        model: "Corolla",
        sizeCategory: "SMALL" as const,
        typicalCapacityOrBody: "Sedan / Hatchback",
        vehicleType: "Passenger Car",
        uses: 6,
      },
      {
        ...smallCar,
        id: "m6",
        name: "Toyota Hilux",
        make: "Toyota",
        model: "Hilux",
        sizeCategory: "MIDDLE" as const,
        typicalCapacityOrBody: "Pickup Truck",
        vehicleType: "Pickup",
        uses: 5,
      },
      {
        ...bigTruck,
        id: "m7",
        name: "Sinotruk HOWO 6x4 Tipper",
        make: "Sinotruk",
        model: "HOWO 6x4 Tipper",
        sizeCategory: "BIG" as const,
        typicalCapacityOrBody: "25-30 ton",
        vehicleType: "Heavy Dump / Tipper",
        uses: 1,
      },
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
    expect(
      within(dialog).queryByText("25-30 ton · Heavy Dump / Tipper")
    ).toBeNull()

    await user.click(within(dialog).getByRole("tab", { name: "Big" }))
    expect(
      within(dialog).getByRole("button", { name: /Sinotruk HOWO 6x4 Tipper/ })
    ).toBeTruthy()
    expect(within(dialog).queryByRole("button", { name: /Toyota Prius/ })).toBeNull()

    await user.click(within(dialog).getByRole("tab", { name: "All" }))
    const search = within(dialog).getByPlaceholderText(
      "Search 7 vehicles by make, model, or type..."
    )
    await user.type(search, "dump")

    expect(
      within(dialog).getByRole("button", { name: /Sinotruk HOWO 6x4 Tipper/ })
    ).toBeTruthy()
    expect(
      within(dialog).queryByRole("button", { name: /Hyundai Tucson/ })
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
    await selectVehicleType(user)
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

  it("quick-creates a missing vehicle inline on 0 matches, selects it, and submits a wash with it", async () => {
    const user = userEvent.setup()
    quickCreateVehicleCategory.mockResolvedValue({
      ok: true,
      data: {
        id: "cat-belta",
        name: "Toyota Belta",
        make: "",
        model: "",
        sizeCategory: "MIDDLE",
        typicalCapacityOrBody: "",
        vehicleType: "",
        basePrice: 5500,
        ownerCutAmount: 2750,
        workerDefaultShare: 2750,
        cleaningPrice: 4500,
        cleaningOwnerCut: 2250,
        cleaningWorkerShare: 2250,
        allowsSimonize: true,
      },
    })
    createWashJob.mockResolvedValue({
      ok: true,
      data: { washJobId: "job-belta", plate: "RAG600F" },
    })

    const models = [
      { ...smallCar, id: "m1", name: "Toyota Prius", sizeCategory: "SMALL" as const, uses: 10 },
      { ...smallCar, id: "m2", name: "Small Car", sizeCategory: "SMALL" as const, uses: 9 },
      {
        ...smallCar,
        id: "m3",
        name: "SUV",
        sizeCategory: "MIDDLE" as const,
        basePrice: 5500,
        ownerCutAmount: 2750,
        workerDefaultShare: 2750,
        cleaningPrice: 4500,
        cleaningOwnerCut: 2250,
        cleaningWorkerShare: 2250,
        uses: 8,
      },
      { ...smallCar, id: "m4", name: "Hyundai Tucson", sizeCategory: "MIDDLE" as const, uses: 7 },
      { ...smallCar, id: "m5", name: "Toyota Corolla", sizeCategory: "SMALL" as const, uses: 6 },
      { ...smallCar, id: "m6", name: "Toyota Hilux", sizeCategory: "MIDDLE" as const, uses: 5 },
      { ...bigTruck, id: "m7", name: "Big Truck", sizeCategory: "BIG" as const, uses: 1 },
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

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAG600F")
    await user.click(screen.getByRole("button", { name: /More \(4\)/ }))

    const dialog = screen.getByRole("dialog", { name: "Vehicle" })
    const search = within(dialog).getByPlaceholderText(
      "Search 7 vehicles by make, model, or type..."
    )

    // Partial match must NOT show quick-add
    await user.type(search, "Toyota")
    expect(within(dialog).queryByText("Not in list")).toBeNull()

    // 0 matches across all sizes shows inline quick-add
    await user.clear(search)
    await user.type(search, "  Toyota   Belta  ")
    expect(within(dialog).getByText("Not in list")).toBeTruthy()
    expect(
      (
        within(dialog).getByRole("button", {
          name: "Select a size",
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true)

    await user.click(within(dialog).getByRole("radio", { name: /Middle/ }))
    expect(
      within(dialog).getByRole("radio", { name: /Wash 5,500 · Clean 4,500 RWF/ })
    ).toBeTruthy()
    await user.click(
      within(dialog).getByRole("button", { name: 'Add "Toyota Belta"' })
    )

    expect(quickCreateVehicleCategory).toHaveBeenCalledWith({
      name: "Toyota Belta",
      sizeCategory: "MIDDLE",
    })
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Vehicle" })).toBeNull()
    )
    expect(
      screen.getByRole("radio", { name: /Toyota Belta/ }).getAttribute(
        "aria-checked"
      )
    ).toBe("true")

    await user.click(screen.getByRole("button", { name: /Aline Uwase/ }))
    await user.click(
      screen.getByRole("button", { name: /Start Wash · 5,500 RWF/ })
    )

    expect(createWashJob).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: "cat-belta",
        chargedAmount: 5500,
      })
    )
  })

  it("guards against duplicates hidden by size filter and pre-selects active size tab on true 0 matches", async () => {
    const user = userEvent.setup()
    const models = [
      { ...smallCar, id: "m1", name: "Toyota Prius", sizeCategory: "SMALL" as const, uses: 10 },
      { ...smallCar, id: "m2", name: "Small Car", sizeCategory: "SMALL" as const, uses: 9 },
      { ...smallCar, id: "m3", name: "SUV", sizeCategory: "MIDDLE" as const, uses: 8 },
      { ...smallCar, id: "m4", name: "Toyota Hilux", sizeCategory: "MIDDLE" as const, uses: 7 },
      { ...smallCar, id: "m5", name: "Toyota Corolla", sizeCategory: "SMALL" as const, uses: 6 },
      { ...smallCar, id: "m6", name: "Hyundai Tucson", sizeCategory: "MIDDLE" as const, uses: 5 },
      { ...bigTruck, id: "m7", name: "Big Truck", sizeCategory: "BIG" as const, uses: 1 },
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

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAH700G")
    await user.click(screen.getByRole("button", { name: /More \(4\)/ }))

    const dialog = screen.getByRole("dialog", { name: "Vehicle" })
    await user.click(within(dialog).getByRole("tab", { name: "Small" }))
    const search = within(dialog).getByPlaceholderText(
      "Search 7 vehicles by make, model, or type..."
    )
    await user.type(search, "Hilux")

    expect(within(dialog).queryByText("Not in list")).toBeNull()
    expect(
      within(dialog).getByText("Found 1 match in other sizes.")
    ).toBeTruthy()
    await user.click(within(dialog).getByRole("button", { name: "Show all sizes" }))
    expect(
      within(dialog).getByRole("button", { name: /Toyota Hilux/ })
    ).toBeTruthy()

    // Active Big tab pre-selects Big when 0 matches exist across all sizes
    await user.click(within(dialog).getByRole("tab", { name: "Big" }))
    await user.clear(search)
    await user.type(search, "Scania R500")
    expect(
      within(dialog)
        .getByRole("radio", { name: /Big/ })
        .getAttribute("aria-checked")
    ).toBe("true")
    expect(
      (
        within(dialog).getByRole("button", {
          name: 'Add "Scania R500"',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(false)
  })

  it("uses the updated defaultSettlementMode prop and shows it read-only in Customize pricing", async () => {
    const user = userEvent.setup()
    createWashJob.mockResolvedValue({
      ok: true,
      data: { washJobId: "job-owner-cut", plate: "RAI800H" },
    })

    const { rerender } = render(
      <NewWashForm
        categories={[smallCar]}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="PAY_AT_COUNTER"
      />
    )

    rerender(
      <NewWashForm
        categories={[smallCar]}
        workers={[baseWorker]}
        recentVehicles={[]}
        suggestedWorkerIds={["worker-1"]}
        defaultSettlementMode="OWNER_CUT"
      />
    )

    await user.type(screen.getByPlaceholderText("RAA 123 A"), "RAI800H")
    await waitForPlateLookup()
    await selectVehicleType(user)
    expect(screen.getByText(/Washer pays owner/)).toBeTruthy()

    await user.click(screen.getByRole("button", { name: /Customize/ }))
    const dialog = screen.getByRole("dialog", { name: "Customize pricing" })
    expect(within(dialog).getByText("Washer pays owner")).toBeTruthy()
    expect(
      within(dialog).getByText("Set in Company settings for all washes")
    ).toBeTruthy()
    expect(
      within(dialog).queryByRole("button", { name: "Pay at counter" })
    ).toBeNull()

    const charged = within(dialog).getByLabelText("Charged amount (RWF)")
    const workerShare = within(dialog).getByLabelText("Worker share (RWF)")
    await user.clear(charged)
    await user.type(charged, "6000")
    await user.clear(workerShare)
    await user.type(workerShare, "2500")
    await user.click(within(dialog).getByRole("button", { name: "Apply" }))

    await user.click(screen.getByRole("button", { name: /Aline Uwase/ }))
    await user.click(
      screen.getByRole("button", { name: /Start Wash · 6,000 RWF/ })
    )

    expect(createWashJob).toHaveBeenCalledWith(
      expect.objectContaining({
        settlementMode: "OWNER_CUT",
        chargedAmount: 6000,
        ownerExpectedCut: 3500,
        workerShares: [{ workerId: "worker-1", shareAmount: 2500 }],
      })
    )
  })
})
