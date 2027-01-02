export const MONTHLY_PRICE_RWF = 15000

export const SETTLEMENT_MODES = ["OWNER_CUT", "PAY_AT_COUNTER"] as const
export const SETTLEMENT_PERIODS = ["DAILY", "WEEKLY", "MONTHLY"] as const
export const CREDIT_WASH_POLICIES = [
  "EXCLUDE_UNTIL_PAID",
  "WORKER_RESPONSIBLE",
] as const
export const PAYMENT_STATUSES = [
  "UNPAID",
  "CASH",
  "MOMO",
  "AIRTEL_MONEY",
  "CREDIT",
  "REMITTED",
] as const
export const CONFIGURABLE_PAYMENT_METHODS = [
  "CASH",
  "MOMO",
  "AIRTEL_MONEY",
  "CREDIT",
] as const
export const DEFAULT_ENABLED_PAYMENT_METHODS = [
  "CASH",
  "MOMO",
  "AIRTEL_MONEY",
] as const
export const WASH_STATUSES = ["IN_PROGRESS", "DONE", "VOIDED"] as const
export const WASH_SERVICE_TYPES = ["CLEANING", "WASH"] as const
export type WashServiceType = (typeof WASH_SERVICE_TYPES)[number]
export const WASH_SERVICE_LABELS = {
  CLEANING: "Cleaning",
  WASH: "Wash",
} as const
export const DEFAULT_SIMONIZE_PRICING = {
  simonizePrice: 1000,
  simonizeOwnerCut: 500,
  simonizeWorkerShare: 500,
} as const
export const EXPENSE_TYPES = [
  "SOAP",
  "WATER",
  "ELECTRICITY",
  "SALARY",
  "ADVANCE",
  "MAINTENANCE",
  "OTHER",
] as const
export const COMMISSION_TYPES = ["DEFAULT", "PERCENT", "FIXED"] as const
export const EQUIPMENT_STATUSES = ["IN_SERVICE", "OUT_OF_SERVICE"] as const

export const SETTLEMENT_LABELS = {
  OWNER_CUT: "Washer pays owner",
  PAY_AT_COUNTER: "Pay at counter",
} as const

export const SETTLEMENT_DESCRIPTIONS = {
  OWNER_CUT:
    "Washer collects from the customer, then remits the owner's cut (fixed or %). Common in Kigali.",
  PAY_AT_COUNTER:
    "Customer pays the car wash at the counter. You later pay the washer their share.",
} as const

export const SETTLEMENT_PERIOD_LABELS = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
} as const

export const SETTLEMENT_PERIOD_DESCRIPTIONS = {
  DAILY: "Settle each worker at the end of the day.",
  WEEKLY: "Balance carries through the week (Mon–Sun). Settle once for the week.",
  MONTHLY:
    "Balance carries through the calendar month. Settle once for the month.",
} as const

export const CREDIT_WASH_POLICY_LABELS = {
  EXCLUDE_UNTIL_PAID: "Exclude credit until customer pays",
  WORKER_RESPONSIBLE: "Washer owes the cut on credit washes",
} as const

export const CREDIT_WASH_POLICY_DESCRIPTIONS = {
  EXCLUDE_UNTIL_PAID:
    "Credit and unpaid washes stay out of settlement. When the customer pays, they enter the next settlement.",
  WORKER_RESPONSIBLE:
    "Washer remits the owner's cut even if the customer has not paid yet (washer floats the credit).",
} as const

export const PAYMENT_LABELS = {
  UNPAID: "Unpaid",
  CASH: "Cash",
  MOMO: "MoMo",
  AIRTEL_MONEY: "Airtel Money",
  CREDIT: "Credit",
  REMITTED: "Remitted",
} as const

export const EQUIPMENT_STATUS_LABELS = {
  IN_SERVICE: "In service",
  OUT_OF_SERVICE: "Out of service",
} as const

export const EXPENSE_LABELS = {
  SOAP: "Soap",
  WATER: "Water",
  ELECTRICITY: "Electricity",
  SALARY: "Salary",
  ADVANCE: "Advance",
  MAINTENANCE: "Maintenance",
  OTHER: "Other",
} as const

export const DEFAULT_EQUIPMENT = [
  {
    name: "Water tank",
    tracksReading: true,
    readingUnit: "%",
    readingDecimals: 0,
  },
  {
    name: "Water pressure",
    tracksReading: true,
    readingUnit: "bar",
    readingDecimals: 1,
  },
  {
    name: "Water pump",
    tracksReading: false,
    readingUnit: "",
    readingDecimals: 0,
  },
  {
    name: "Pressure washer",
    tracksReading: false,
    readingUnit: "",
    readingDecimals: 0,
  },
  {
    name: "Generator",
    tracksReading: false,
    readingUnit: "",
    readingDecimals: 0,
  },
  {
    name: "Vacuum",
    tracksReading: false,
    readingUnit: "",
    readingDecimals: 0,
  },
  {
    name: "Air compressor",
    tracksReading: false,
    readingUnit: "",
    readingDecimals: 0,
  },
  {
    name: "Soap / foam tank",
    tracksReading: true,
    readingUnit: "%",
    readingDecimals: 0,
  },
  {
    name: "Hoses and guns",
    tracksReading: false,
    readingUnit: "",
    readingDecimals: 0,
  },
  {
    name: "Wash bay drain",
    tracksReading: false,
    readingUnit: "",
    readingDecimals: 0,
  },
] as const

export const DEFAULT_CATEGORIES = [
  {
    name: "Small Car",
    make: "",
    model: "",
    sizeCategory: "SMALL" as const,
    typicalCapacityOrBody: "",
    vehicleType: "",
    basePrice: 4000,
    ownerCutAmount: 2000,
    workerDefaultShare: 2000,
    cleaningPrice: 3000,
    cleaningOwnerCut: 1500,
    cleaningWorkerShare: 1500,
    allowsSimonize: true,
  },
  {
    name: "SUV",
    make: "",
    model: "",
    sizeCategory: "MIDDLE" as const,
    typicalCapacityOrBody: "",
    vehicleType: "",
    basePrice: 5000,
    ownerCutAmount: 2500,
    workerDefaultShare: 2500,
    cleaningPrice: 4000,
    cleaningOwnerCut: 2000,
    cleaningWorkerShare: 2000,
    allowsSimonize: true,
  },
  {
    name: "Big Truck",
    make: "",
    model: "",
    sizeCategory: "BIG" as const,
    typicalCapacityOrBody: "",
    vehicleType: "",
    basePrice: 8000,
    ownerCutAmount: 4000,
    workerDefaultShare: 4000,
    cleaningPrice: 6000,
    cleaningOwnerCut: 3000,
    cleaningWorkerShare: 3000,
    allowsSimonize: false,
  },
] as const
