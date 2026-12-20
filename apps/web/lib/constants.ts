export const MONTHLY_PRICE_RWF = 15000

export const SETTLEMENT_MODES = ["OWNER_CUT", "PAY_AT_COUNTER"] as const
export const PAYMENT_STATUSES = [
  "UNPAID",
  "CASH",
  "MOMO",
  "AIRTEL_MONEY",
  "CREDIT",
  "REMITTED",
] as const
export const WASH_STATUSES = ["IN_PROGRESS", "DONE", "VOIDED"] as const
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

export const SETTLEMENT_LABELS = {
  OWNER_CUT: "Owner's cut",
  PAY_AT_COUNTER: "Pay at counter",
} as const

export const PAYMENT_LABELS = {
  UNPAID: "Unpaid",
  CASH: "Cash",
  MOMO: "MoMo",
  AIRTEL_MONEY: "Airtel Money",
  CREDIT: "Credit",
  REMITTED: "Remitted",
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

export const DEFAULT_CATEGORIES = [
  {
    name: "Small Car",
    basePrice: 3000,
    ownerCutAmount: 1500,
    workerDefaultShare: 1500,
  },
  {
    name: "SUV",
    basePrice: 5000,
    ownerCutAmount: 2500,
    workerDefaultShare: 2500,
  },
  {
    name: "Big Truck",
    basePrice: 8000,
    ownerCutAmount: 4000,
    workerDefaultShare: 4000,
  },
] as const
