import { DEFAULT_CATEGORIES } from "@/lib/constants"
import { createId } from "@/lib/ids"

export const VEHICLE_SIZE_CATEGORIES = ["SMALL", "MIDDLE", "BIG"] as const
export type VehicleSizeCategory = (typeof VEHICLE_SIZE_CATEGORIES)[number]

export const VEHICLE_SIZE_LABELS: Record<VehicleSizeCategory, string> = {
  SMALL: "Small",
  MIDDLE: "Middle",
  BIG: "Big",
}

export type TierPricing = {
  basePrice: number
  ownerCutAmount: number
  workerDefaultShare: number
  cleaningPrice: number
  cleaningOwnerCut: number
  cleaningWorkerShare: number
  allowsSimonize: boolean
}

export const DEFAULT_SIZE_PRICING: Record<VehicleSizeCategory, TierPricing> = {
  SMALL: {
    basePrice: 4000,
    ownerCutAmount: 2000,
    workerDefaultShare: 2000,
    cleaningPrice: 3000,
    cleaningOwnerCut: 1500,
    cleaningWorkerShare: 1500,
    allowsSimonize: true,
  },
  MIDDLE: {
    basePrice: 5000,
    ownerCutAmount: 2500,
    workerDefaultShare: 2500,
    cleaningPrice: 4000,
    cleaningOwnerCut: 2000,
    cleaningWorkerShare: 2000,
    allowsSimonize: true,
  },
  BIG: {
    basePrice: 8000,
    ownerCutAmount: 4000,
    workerDefaultShare: 4000,
    cleaningPrice: 6000,
    cleaningOwnerCut: 3000,
    cleaningWorkerShare: 3000,
    allowsSimonize: false,
  },
}

export type SeededVehicleEntry = {
  make: string
  model: string
  sizeCategory: VehicleSizeCategory
  typicalCapacityOrBody: string
  vehicleType: string
}

export const SEEDED_VEHICLE_CATALOG: readonly SeededVehicleEntry[] = [
  // SMALL (25)
  {
    make: "Toyota",
    model: "Corolla",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Sedan / Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Toyota",
    model: "Vitz",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Toyota",
    model: "Prius",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hybrid Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Toyota",
    model: "Aqua",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hybrid Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Toyota",
    model: "Auris",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Toyota",
    model: "Premio",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Sedan",
    vehicleType: "Passenger Car",
  },
  {
    make: "Toyota",
    model: "Carina",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Sedan",
    vehicleType: "Passenger Car",
  },
  {
    make: "Hyundai",
    model: "Grand i10",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Hyundai",
    model: "i10",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Hyundai",
    model: "i20",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Hyundai",
    model: "Accent",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Sedan",
    vehicleType: "Passenger Car",
  },
  {
    make: "Suzuki",
    model: "Swift",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Suzuki",
    model: "Alto",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Suzuki",
    model: "Dzire",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Sedan",
    vehicleType: "Passenger Car",
  },
  {
    make: "Volkswagen",
    model: "Polo / Polo Vivo",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Volkswagen",
    model: "Golf",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Volkswagen",
    model: "e-Golf",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Electric Hatchback",
    vehicleType: "Passenger EV",
  },
  {
    make: "Honda",
    model: "Fit",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Kia",
    model: "Picanto",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback",
    vehicleType: "Passenger Car",
  },
  {
    make: "Kia",
    model: "Rio",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Hatchback / Sedan",
    vehicleType: "Passenger Car",
  },
  {
    make: "Mercedes-Benz",
    model: "C-Class",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Sedan",
    vehicleType: "Passenger Car",
  },
  {
    make: "Mercedes-Benz",
    model: "E-Class",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Sedan",
    vehicleType: "Passenger Car",
  },
  {
    make: "Nissan",
    model: "Leaf",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Electric Hatchback",
    vehicleType: "Passenger EV",
  },
  {
    make: "Leapmotor",
    model: "T03",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Electric Hatchback",
    vehicleType: "Passenger EV",
  },
  {
    make: "BYD",
    model: "Dolphin / Seagull",
    sizeCategory: "SMALL",
    typicalCapacityOrBody: "Electric Hatchback",
    vehicleType: "Passenger EV",
  },

  // MIDDLE (38)
  {
    make: "Toyota",
    model: "RAV4",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Toyota",
    model: "Land Cruiser Prado",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Full-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Toyota",
    model: "Land Cruiser V8 / 300",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Full-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Toyota",
    model: "Harrier",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Toyota",
    model: "Corolla Cross",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Compact SUV",
    vehicleType: "SUV",
  },
  {
    make: "Toyota",
    model: "Rush",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Compact SUV",
    vehicleType: "SUV",
  },
  {
    make: "Toyota",
    model: "Highlander",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Mid-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Toyota",
    model: "Hilux",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Pickup Truck",
    vehicleType: "Pickup",
  },
  {
    make: "Toyota",
    model: "Hiace",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Minibus / Van",
    vehicleType: "Van / Matatu",
  },
  {
    make: "Toyota",
    model: "Noah / Voxy",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "MPV / Minivan",
    vehicleType: "Van",
  },
  {
    make: "Toyota",
    model: "Coaster",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Minibus",
    vehicleType: "Bus / Van",
  },
  {
    make: "Hyundai",
    model: "Tucson",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Hyundai",
    model: "Santa Fe",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Mid-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Hyundai",
    model: "Creta",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Compact SUV",
    vehicleType: "SUV",
  },
  {
    make: "Hyundai",
    model: "Kona",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Compact SUV",
    vehicleType: "SUV",
  },
  {
    make: "Nissan",
    model: "X-Trail",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Nissan",
    model: "Qashqai",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Compact SUV",
    vehicleType: "SUV",
  },
  {
    make: "Nissan",
    model: "Juke",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Compact SUV",
    vehicleType: "SUV",
  },
  {
    make: "Nissan",
    model: "Patrol",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Full-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Nissan",
    model: "Hardbody (NP300)",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Pickup Truck",
    vehicleType: "Pickup",
  },
  {
    make: "Nissan",
    model: "Navara",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Pickup Truck",
    vehicleType: "Pickup",
  },
  {
    make: "Kia",
    model: "Sportage",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Kia",
    model: "Sorento",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Mid-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Kia",
    model: "EV6",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Electric Crossover",
    vehicleType: "SUV EV",
  },
  {
    make: "Mazda",
    model: "CX-5",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Subaru",
    model: "Forester",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Mitsubishi",
    model: "Pajero",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Full-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Mitsubishi",
    model: "Outlander",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Mitsubishi",
    model: "L200",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Pickup Truck",
    vehicleType: "Pickup",
  },
  {
    make: "Honda",
    model: "CR-V",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Honda",
    model: "Vezel",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Compact SUV",
    vehicleType: "SUV",
  },
  {
    make: "Land Rover",
    model: "Discovery Sport",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV",
    vehicleType: "SUV",
  },
  {
    make: "Land Rover",
    model: "Range Rover Sport",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Full-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Mercedes-Benz",
    model: "G-Class",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Full-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Volkswagen",
    model: "Tiguan",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "SUV / Crossover",
    vehicleType: "SUV",
  },
  {
    make: "Volkswagen",
    model: "Teramont",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Full-size SUV",
    vehicleType: "SUV",
  },
  {
    make: "Ford",
    model: "Ranger",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Pickup Truck",
    vehicleType: "Pickup",
  },
  {
    make: "Isuzu",
    model: "D-Max",
    sizeCategory: "MIDDLE",
    typicalCapacityOrBody: "Pickup Truck",
    vehicleType: "Pickup",
  },

  // BIG (38)
  {
    make: "Isuzu",
    model: "N-Series (NKR/NPR/NQR)",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "3-8 ton",
    vehicleType: "Light Truck / Box / Tipper",
  },
  {
    make: "Isuzu",
    model: "Q-Series",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "4-5 ton",
    vehicleType: "Light Truck / Delivery",
  },
  {
    make: "Mitsubishi Fuso",
    model: "Canter",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "3-5 ton",
    vehicleType: "Light Truck / Tipper",
  },
  {
    make: "Toyota",
    model: "Dyna",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "2-4 ton",
    vehicleType: "Light Truck / Flatbed",
  },
  {
    make: "Forland",
    model: "L5 / L5e / L7",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "3-5 ton",
    vehicleType: "Light Truck / Tipper",
  },
  {
    make: "Forland",
    model: "T5e / T6",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "1-3 ton",
    vehicleType: "Mini Truck / Delivery",
  },
  {
    make: "FAW",
    model: "Tiger V",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "3-6 ton",
    vehicleType: "Light Truck / Box",
  },
  {
    make: "Sinotruk",
    model: "HOWO Light Duty",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "4-8 ton",
    vehicleType: "Light Truck / Box",
  },
  {
    make: "Isuzu",
    model: "F-Series (FRR/FSR/FVR/FVZ)",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "10-25 ton",
    vehicleType: "Medium Truck / Cargo / Tipper",
  },
  {
    make: "Mitsubishi Fuso",
    model: "Fighter",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "10-16 ton",
    vehicleType: "Medium Truck / Flatbed",
  },
  {
    make: "Hino",
    model: "500 Series",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "10-18 ton",
    vehicleType: "Medium Truck / Cargo",
  },
  {
    make: "Chenglong",
    model: "M3 (4x2)",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "10-15 ton",
    vehicleType: "Inter-city Cargo / Box",
  },
  {
    make: "Mercedes-Benz",
    model: "Atego / Axor",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "10-18 ton",
    vehicleType: "Medium Truck / Box",
  },
  {
    make: "Forland",
    model: "M5 / S1 (Electric)",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "8-15 ton",
    vehicleType: "Electric Cargo Truck",
  },
  {
    make: "Sinotruk",
    model: "HOWO 6x4 Tipper",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "25-30 ton",
    vehicleType: "Heavy Dump / Tipper",
  },
  {
    make: "Sinotruk",
    model: "HOWO 8x4 TX Tipper",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "30-40 ton",
    vehicleType: "Heavy Dump / Tipper",
  },
  {
    make: "Shacman",
    model: "F3000 6x4 Dump",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "25-30 ton",
    vehicleType: "Heavy Dump / Tipper",
  },
  {
    make: "Shacman",
    model: "F3000 8x4 Dump",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "30-40 ton",
    vehicleType: "Heavy Dump / Tipper",
  },
  {
    make: "Shacman",
    model: "X5000E 6x4 Electric Dump",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "25-30 ton",
    vehicleType: "Electric Dump Truck",
  },
  {
    make: "Mercedes-Benz",
    model: "Actros (Tipper/Rigid)",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "25-40 ton",
    vehicleType: "Heavy Dump / Cargo",
  },
  {
    make: "Isuzu",
    model: "C & E Series (CXZ/CYZ)",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "33-41 ton",
    vehicleType: "Heavy Tipper / Cargo",
  },
  {
    make: "FAW",
    model: "J6P / JH6 Tipper",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "25-35 ton",
    vehicleType: "Heavy Dump / Tipper",
  },
  {
    make: "Foton",
    model: "Auman EST Tipper",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "25-35 ton",
    vehicleType: "Heavy Dump / Tipper",
  },
  {
    make: "Shacman",
    model: "H3000 6x4 Tractor Head",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "Shacman",
    model: "F3000S 6x4 Tractor Head",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "Sinotruk",
    model: "HOWO A7 / T7H Tractor",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "Mercedes-Benz",
    model: "Actros Tractor Head",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "Volvo",
    model: "FH / FMX Tractor",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "Scania",
    model: "R-Series / G-Series",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "MAN",
    model: "TGS / TGX Tractor",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "FAW",
    model: "J6P / JH6 Tractor",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "Foton",
    model: "Auman Tractor Head",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "40+ ton GCW",
    vehicleType: "Semi-Trailer / Tractor",
  },
  {
    make: "Sinotruk",
    model: "HOWO Concrete Mixer",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "8-12 cbm",
    vehicleType: "Concrete Mixer",
  },
  {
    make: "Shacman",
    model: "F3000 Concrete Mixer",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "8-12 cbm",
    vehicleType: "Concrete Mixer",
  },
  {
    make: "Sinotruk",
    model: "HOWO Fuel / Water Tanker",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "15,000-30,000 L",
    vehicleType: "Tanker",
  },
  {
    make: "Shacman",
    model: "F3000 Fuel / Water Tanker",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "15,000-30,000 L",
    vehicleType: "Tanker",
  },
  {
    make: "Isuzu",
    model: "F-Series Water/Fuel Bowser",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "10,000-15,000 L",
    vehicleType: "Tanker",
  },
  {
    make: "Forland",
    model: "H7 Garbage Compactor",
    sizeCategory: "BIG",
    typicalCapacityOrBody: "Municipal",
    vehicleType: "Compactor / Waste",
  },
] as const

export function normalizeVehicleName(name: string) {
  return name.trim().replace(/\s+/g, " ")
}

export function resolveSizeTierPricing(
  categories: readonly (TierPricing & {
    name?: string
    make?: string | null
    sizeCategory?: VehicleSizeCategory | null
  })[],
  sizeCategory: VehicleSizeCategory
): TierPricing {
  const defaultNames = new Set<string>(
    DEFAULT_CATEGORIES.map((category) => category.name)
  )
  const genericDefault = categories.find(
    (item) =>
      item.sizeCategory === sizeCategory &&
      (item.make ?? "") === "" &&
      item.name !== undefined &&
      defaultNames.has(item.name)
  )
  const genericAny =
    genericDefault ??
    categories.find(
      (item) => item.sizeCategory === sizeCategory && (item.make ?? "") === ""
    )
  const matched =
    genericAny ??
    categories.find((item) => item.sizeCategory === sizeCategory) ??
    DEFAULT_SIZE_PRICING[sizeCategory]

  return {
    basePrice: matched.basePrice,
    ownerCutAmount: matched.ownerCutAmount,
    workerDefaultShare: matched.workerDefaultShare,
    cleaningPrice: matched.cleaningPrice,
    cleaningOwnerCut: matched.cleaningOwnerCut,
    cleaningWorkerShare: matched.cleaningWorkerShare,
    allowsSimonize: matched.allowsSimonize,
  }
}

export function defaultAllowsSimonize(entry: {
  sizeCategory: VehicleSizeCategory
  model: string
  vehicleType: string
}) {
  if (entry.sizeCategory === "BIG") return false
  return !/coaster|\bbus\b/i.test(`${entry.model} ${entry.vehicleType}`)
}

export function seededVehicleName(entry: { make: string; model: string }) {
  return `${entry.make} ${entry.model}`.trim()
}

export function defaultVehicleCategoryRows(
  carWashId: string,
  tierPricingOverrides?: Partial<Record<VehicleSizeCategory, TierPricing>>
) {
  const genericRows = DEFAULT_CATEGORIES.map((category) => {
    const override = tierPricingOverrides?.[category.sizeCategory]
    return {
      id: createId(),
      carWashId,
      name: category.name,
      make: category.make,
      model: category.model,
      sizeCategory: category.sizeCategory,
      typicalCapacityOrBody: category.typicalCapacityOrBody,
      vehicleType: category.vehicleType,
      basePrice: override?.basePrice ?? category.basePrice,
      ownerCutAmount: override?.ownerCutAmount ?? category.ownerCutAmount,
      workerDefaultShare:
        override?.workerDefaultShare ?? category.workerDefaultShare,
      cleaningPrice: override?.cleaningPrice ?? category.cleaningPrice,
      cleaningOwnerCut: override?.cleaningOwnerCut ?? category.cleaningOwnerCut,
      cleaningWorkerShare:
        override?.cleaningWorkerShare ?? category.cleaningWorkerShare,
      allowsSimonize: override?.allowsSimonize ?? category.allowsSimonize,
    }
  })

  const catalogRows = SEEDED_VEHICLE_CATALOG.map((entry) => {
    const basePricing =
      tierPricingOverrides?.[entry.sizeCategory] ??
      DEFAULT_SIZE_PRICING[entry.sizeCategory]
    const allowsSimonize = defaultAllowsSimonize(entry)
      ? basePricing.allowsSimonize
      : false

    return {
      id: createId(),
      carWashId,
      name: seededVehicleName(entry),
      make: entry.make,
      model: entry.model,
      sizeCategory: entry.sizeCategory,
      typicalCapacityOrBody: entry.typicalCapacityOrBody,
      vehicleType: entry.vehicleType,
      basePrice: basePricing.basePrice,
      ownerCutAmount: basePricing.ownerCutAmount,
      workerDefaultShare: basePricing.workerDefaultShare,
      cleaningPrice: basePricing.cleaningPrice,
      cleaningOwnerCut: basePricing.cleaningOwnerCut,
      cleaningWorkerShare: basePricing.cleaningWorkerShare,
      allowsSimonize,
    }
  })

  return [...genericRows, ...catalogRows]
}

export function formatVehicleClarification(item: {
  typicalCapacityOrBody?: string | null
  vehicleType?: string | null
}) {
  const body = item.typicalCapacityOrBody?.trim() ?? ""
  const type = item.vehicleType?.trim() ?? ""

  if (body && type) {
    if (body.toLowerCase() === type.toLowerCase()) return body
    return `${body} · ${type}`
  }
  return body || type
}

export type SearchableVehicle = {
  name: string
  make?: string | null
  model?: string | null
  sizeCategory?: VehicleSizeCategory | null
  typicalCapacityOrBody?: string | null
  vehicleType?: string | null
}

export function matchesVehicleSearch(item: SearchableVehicle, query: string) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true

  const sizeLabel = item.sizeCategory
    ? VEHICLE_SIZE_LABELS[item.sizeCategory]
    : ""
  const haystack = [
    item.name,
    item.make ?? "",
    item.model ?? "",
    item.sizeCategory ?? "",
    sizeLabel,
    item.typicalCapacityOrBody ?? "",
    item.vehicleType ?? "",
  ]
    .join(" ")
    .toLowerCase()

  return tokens.every((token) => haystack.includes(token))
}

export function findSimilarVehicles<T extends SearchableVehicle>(
  items: readonly T[],
  query: string,
  limit = 4
): T[] {
  const trimmed = query.trim().toLowerCase()
  if (trimmed.length < 2) return []

  const rawTokens = trimmed.split(/\s+/).filter(Boolean)
  const multiCharTokens = rawTokens.filter((token) => token.length > 1)
  const tokens = multiCharTokens.length > 0 ? multiCharTokens : rawTokens

  const scored: { item: T; score: number }[] = []

  for (const item of items) {
    const name = item.name.toLowerCase()
    const make = (item.make ?? "").toLowerCase()
    const model = (item.model ?? "").toLowerCase()
    const body = (item.typicalCapacityOrBody ?? "").toLowerCase()
    const type = (item.vehicleType ?? "").toLowerCase()
    const size = item.sizeCategory ? item.sizeCategory.toLowerCase() : ""
    const sizeLabel = item.sizeCategory
      ? VEHICLE_SIZE_LABELS[item.sizeCategory].toLowerCase()
      : ""

    let score = 0
    let matchedMakeOrModel = false

    if (name.includes(trimmed)) {
      score += 10
    }

    for (const token of tokens) {
      if (make && make.includes(token)) {
        score += 4
        matchedMakeOrModel = true
      } else if (name.includes(token) || (model && model.includes(token))) {
        score += 4
        matchedMakeOrModel = true
      }

      if (
        (body && body.includes(token)) ||
        (type && type.includes(token)) ||
        (size && size.includes(token)) ||
        (sizeLabel && sizeLabel.includes(token))
      ) {
        score += 2
      }
    }

    if (score === 0) continue

    if (make && matchedMakeOrModel) {
      score += 1
    }

    scored.push({ item, score })
  }

  return scored
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .slice(0, limit)
    .map((entry) => entry.item)
}
