import { describe, expect, it } from "vitest"

import {
  DEFAULT_SIZE_PRICING,
  SEEDED_VEHICLE_CATALOG,
  defaultAllowsSimonize,
  defaultVehicleCategoryRows,
  findSimilarVehicles,
  formatVehicleClarification,
  matchesVehicleSearch,
  normalizeVehicleName,
  resolveSizeTierPricing,
  seededVehicleName,
} from "./vehicle-catalog"

describe("vehicle-catalog", () => {
  it("contains all 101 seeded vehicles with expected size breakdown", () => {
    expect(SEEDED_VEHICLE_CATALOG).toHaveLength(101)
    expect(
      SEEDED_VEHICLE_CATALOG.filter((item) => item.sizeCategory === "SMALL")
    ).toHaveLength(25)
    expect(
      SEEDED_VEHICLE_CATALOG.filter((item) => item.sizeCategory === "MIDDLE")
    ).toHaveLength(38)
    expect(
      SEEDED_VEHICLE_CATALOG.filter((item) => item.sizeCategory === "BIG")
    ).toHaveLength(38)
  })

  it("produces unique names across generic categories and seeded models", () => {
    const rows = defaultVehicleCategoryRows("cw-test")
    expect(rows).toHaveLength(104)

    const names = rows.map((row) => row.name)
    expect(new Set(names).size).toBe(104)
  })

  it("has balanced default pricing splits for every size", () => {
    for (const pricing of Object.values(DEFAULT_SIZE_PRICING)) {
      expect(pricing.ownerCutAmount + pricing.workerDefaultShare).toBe(
        pricing.basePrice
      )
      expect(pricing.cleaningOwnerCut + pricing.cleaningWorkerShare).toBe(
        pricing.cleaningPrice
      )
    }
  })

  it("disables Simonize on BIG vehicles and Toyota Coaster", () => {
    const rows = defaultVehicleCategoryRows("cw-test")
    const coaster = rows.find((row) => row.name === "Toyota Coaster")
    expect(coaster?.allowsSimonize).toBe(false)

    const bigRows = rows.filter((row) => row.sizeCategory === "BIG")
    expect(bigRows.every((row) => row.allowsSimonize === false)).toBe(true)

    const rav4 = rows.find((row) => row.name === "Toyota RAV4")
    expect(rav4?.allowsSimonize).toBe(true)

    expect(
      defaultAllowsSimonize({
        sizeCategory: "MIDDLE",
        model: "Hiace",
        vehicleType: "Van / Matatu",
      })
    ).toBe(true)
    expect(
      defaultAllowsSimonize({
        sizeCategory: "MIDDLE",
        model: "Coaster",
        vehicleType: "Bus / Van",
      })
    ).toBe(false)
  })

  it("preserves exact CSV values for quoted capacity rows", () => {
    const howoTanker = SEEDED_VEHICLE_CATALOG.find(
      (item) => seededVehicleName(item) === "Sinotruk HOWO Fuel / Water Tanker"
    )
    expect(howoTanker?.typicalCapacityOrBody).toBe("15,000-30,000 L")

    const isuzuBowser = SEEDED_VEHICLE_CATALOG.find(
      (item) =>
        seededVehicleName(item) === "Isuzu F-Series Water/Fuel Bowser"
    )
    expect(isuzuBowser?.typicalCapacityOrBody).toBe("10,000-15,000 L")
  })

  it("applies tier pricing overrides without enabling Simonize on ineligible vehicles", () => {
    const rows = defaultVehicleCategoryRows("cw-test", {
      MIDDLE: {
        basePrice: 6000,
        ownerCutAmount: 3000,
        workerDefaultShare: 3000,
        cleaningPrice: 4500,
        cleaningOwnerCut: 2250,
        cleaningWorkerShare: 2250,
        allowsSimonize: true,
      },
    })

    const rav4 = rows.find((row) => row.name === "Toyota RAV4")
    expect(rav4?.basePrice).toBe(6000)
    expect(rav4?.allowsSimonize).toBe(true)

    const coaster = rows.find((row) => row.name === "Toyota Coaster")
    expect(coaster?.basePrice).toBe(6000)
    expect(coaster?.allowsSimonize).toBe(false)
  })

  it("formats clarification text cleanly without duplicating identical values", () => {
    expect(
      formatVehicleClarification({
        typicalCapacityOrBody: "SUV / Crossover",
        vehicleType: "SUV",
      })
    ).toBe("SUV / Crossover · SUV")
    expect(
      formatVehicleClarification({
        typicalCapacityOrBody: "SUV",
        vehicleType: "SUV",
      })
    ).toBe("SUV")
    expect(
      formatVehicleClarification({
        typicalCapacityOrBody: "",
        vehicleType: "",
      })
    ).toBe("")
  })

  it("matches multi-token search queries across name, make, model, size, body, and type", () => {
    const item = {
      name: "Sinotruk HOWO 6x4 Tipper",
      make: "Sinotruk",
      model: "HOWO 6x4 Tipper",
      sizeCategory: "BIG" as const,
      typicalCapacityOrBody: "25-30 ton",
      vehicleType: "Heavy Dump / Tipper",
    }

    expect(matchesVehicleSearch(item, "")).toBe(true)
    expect(matchesVehicleSearch(item, "howo")).toBe(true)
    expect(matchesVehicleSearch(item, "25-30 dump")).toBe(true)
    expect(matchesVehicleSearch(item, "big sinotruk")).toBe(true)
    expect(matchesVehicleSearch(item, "toyota")).toBe(false)
  })

  it("finds similar vehicles for pricing guidance without requiring an exact match", () => {
    const pool = [
      {
        name: "Small Car",
        make: "",
        model: "",
        sizeCategory: "SMALL" as const,
        typicalCapacityOrBody: "",
        vehicleType: "",
      },
      {
        name: "Toyota RAV4",
        make: "Toyota",
        model: "RAV4",
        sizeCategory: "MIDDLE" as const,
        typicalCapacityOrBody: "SUV / Crossover",
        vehicleType: "SUV",
      },
      {
        name: "Toyota Corolla",
        make: "Toyota",
        model: "Corolla",
        sizeCategory: "SMALL" as const,
        typicalCapacityOrBody: "Sedan / Hatchback",
        vehicleType: "Passenger Car",
      },
      {
        name: "Kia Sorento",
        make: "Kia",
        model: "Sorento",
        sizeCategory: "MIDDLE" as const,
        typicalCapacityOrBody: "Mid-size SUV",
        vehicleType: "SUV",
      },
      {
        name: "Sinotruk HOWO 6x4 Tipper",
        make: "Sinotruk",
        model: "HOWO 6x4 Tipper",
        sizeCategory: "BIG" as const,
        typicalCapacityOrBody: "25-30 ton",
        vehicleType: "Heavy Dump / Tipper",
      },
    ]

    expect(findSimilarVehicles(pool, "T")).toEqual([])
    expect(findSimilarVehicles(pool, "")).toEqual([])

    const toyotaFortuner = findSimilarVehicles(pool, "Toyota Fortuner")
    expect(toyotaFortuner.map((item) => item.name)).toEqual([
      "Toyota Corolla",
      "Toyota RAV4",
    ])

    const toyotaSuv = findSimilarVehicles(pool, "Toyota SUV")
    expect(toyotaSuv[0]?.name).toBe("Toyota RAV4")
    expect(toyotaSuv.map((item) => item.name)).toContain("Kia Sorento")

    const tipper = findSimilarVehicles(pool, "Dump Tipper")
    expect(tipper[0]?.name).toBe("Sinotruk HOWO 6x4 Tipper")
  })

  it("normalizes vehicle names by trimming and collapsing internal spaces", () => {
    expect(normalizeVehicleName("  Toyota   Belta  ")).toBe("Toyota Belta")
    expect(normalizeVehicleName("   ")).toBe("")
  })

  it("resolves size tier pricing preferring generic defaults over custom rows", () => {
    const custom = {
      name: "Custom Car",
      make: "",
      sizeCategory: "MIDDLE" as const,
      basePrice: 9999,
      ownerCutAmount: 5000,
      workerDefaultShare: 4999,
      cleaningPrice: 7777,
      cleaningOwnerCut: 3888,
      cleaningWorkerShare: 3889,
      allowsSimonize: true,
    }
    const genericDefault = {
      name: "SUV",
      make: "",
      sizeCategory: "MIDDLE" as const,
      basePrice: 6000,
      ownerCutAmount: 3000,
      workerDefaultShare: 3000,
      cleaningPrice: 4500,
      cleaningOwnerCut: 2250,
      cleaningWorkerShare: 2250,
      allowsSimonize: true,
    }
    const namedModel = {
      name: "Toyota RAV4",
      make: "Toyota",
      sizeCategory: "MIDDLE" as const,
      basePrice: 5500,
      ownerCutAmount: 2750,
      workerDefaultShare: 2750,
      cleaningPrice: 4200,
      cleaningOwnerCut: 2100,
      cleaningWorkerShare: 2100,
      allowsSimonize: true,
    }

    expect(
      resolveSizeTierPricing([custom, namedModel, genericDefault], "MIDDLE")
    ).toEqual({
      basePrice: 6000,
      ownerCutAmount: 3000,
      workerDefaultShare: 3000,
      cleaningPrice: 4500,
      cleaningOwnerCut: 2250,
      cleaningWorkerShare: 2250,
      allowsSimonize: true,
    })

    // Without default generic name, falls back to first generic row
    expect(resolveSizeTierPricing([namedModel, custom], "MIDDLE").basePrice).toBe(
      9999
    )

    // Without any generic row, falls back to first row matching size
    expect(resolveSizeTierPricing([namedModel], "MIDDLE").basePrice).toBe(5500)

    // Without any matching row, falls back to DEFAULT_SIZE_PRICING
    expect(resolveSizeTierPricing([namedModel], "BIG")).toEqual(
      DEFAULT_SIZE_PRICING.BIG
    )
  })
})
