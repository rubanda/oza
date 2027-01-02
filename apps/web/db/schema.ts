import { relations } from "drizzle-orm"
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

export const userRoleEnum = pgEnum("user_role", ["OWNER", "MANAGER"])
export const settlementModeEnum = pgEnum("settlement_mode", [
  "OWNER_CUT",
  "PAY_AT_COUNTER",
])
export const settlementPeriodEnum = pgEnum("settlement_period", [
  "DAILY",
  "WEEKLY",
  "MONTHLY",
])
export const creditWashPolicyEnum = pgEnum("credit_wash_policy", [
  "EXCLUDE_UNTIL_PAID",
  "WORKER_RESPONSIBLE",
])
export const commissionTypeEnum = pgEnum("commission_type", [
  "DEFAULT",
  "PERCENT",
  "FIXED",
])
export const washStatusEnum = pgEnum("wash_status", [
  "IN_PROGRESS",
  "DONE",
  "VOIDED",
])
export const washServiceTypeEnum = pgEnum("wash_service_type", [
  "CLEANING",
  "WASH",
])
export const paymentStatusEnum = pgEnum("payment_status", [
  "UNPAID",
  "CASH",
  "MOMO",
  "AIRTEL_MONEY",
  "CREDIT",
  "REMITTED",
])
export const workerSettlementEnum = pgEnum("worker_settlement_status", [
  "PENDING",
  "PAID",
  "DEDUCTED",
])
export const expenseTypeEnum = pgEnum("expense_type", [
  "SOAP",
  "WATER",
  "ELECTRICITY",
  "SALARY",
  "ADVANCE",
  "MAINTENANCE",
  "OTHER",
])
export const equipmentStatusEnum = pgEnum("equipment_status", [
  "IN_SERVICE",
  "OUT_OF_SERVICE",
])
export const vehicleSizeCategoryEnum = pgEnum("vehicle_size_category", [
  "SMALL",
  "MIDDLE",
  "BIG",
])

export const carWashes = pgTable("car_washes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location").notNull().default(""),
  defaultSettlementMode: settlementModeEnum("default_settlement_mode")
    .notNull()
    .default("PAY_AT_COUNTER"),
  settlementPeriod: settlementPeriodEnum("settlement_period")
    .notNull()
    .default("DAILY"),
  creditWashPolicy: creditWashPolicyEnum("credit_wash_policy")
    .notNull()
    .default("EXCLUDE_UNTIL_PAID"),
  enabledPaymentMethods: text("enabled_payment_methods")
    .notNull()
    .default("CASH,MOMO,AIRTEL_MONEY"),
  showReceiptGrossAndPayouts: boolean("show_receipt_gross_and_payouts")
    .notNull()
    .default(true),
  simonizePrice: integer("simonize_price").notNull().default(1000),
  simonizeOwnerCut: integer("simonize_owner_cut").notNull().default(500),
  simonizeWorkerShare: integer("simonize_worker_share").notNull().default(500),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    role: userRoleEnum("role").notNull().default("OWNER"),
    isActive: boolean("is_active").notNull().default(true),
    carWashId: text("car_wash_id").references(() => carWashes.id, {
      onDelete: "set null",
    }),
  },
  (table) => [index("user_car_wash_id_idx").on(table.carWashId)]
)

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)]
)

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)]
)

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
})

export const workers = pgTable(
  "workers",
  {
    id: text("id").primaryKey(),
    carWashId: text("car_wash_id")
      .notNull()
      .references(() => carWashes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    commissionType: commissionTypeEnum("commission_type")
      .notNull()
      .default("DEFAULT"),
    commissionValue: integer("commission_value").notNull().default(0),
    settlementPeriod: settlementPeriodEnum("settlement_period"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("workers_car_wash_id_idx").on(table.carWashId),
    index("workers_car_wash_active_idx").on(table.carWashId, table.isActive),
  ]
)

export const vehicleCategories = pgTable(
  "vehicle_categories",
  {
    id: text("id").primaryKey(),
    carWashId: text("car_wash_id")
      .notNull()
      .references(() => carWashes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    make: text("make").notNull().default(""),
    model: text("model").notNull().default(""),
    sizeCategory: vehicleSizeCategoryEnum("size_category"),
    typicalCapacityOrBody: text("typical_capacity_or_body").notNull().default(""),
    vehicleType: text("vehicle_type").notNull().default(""),
    basePrice: integer("base_price").notNull(),
    ownerCutAmount: integer("owner_cut_amount").notNull(),
    workerDefaultShare: integer("worker_default_share").notNull(),
    cleaningPrice: integer("cleaning_price").notNull().default(3000),
    cleaningOwnerCut: integer("cleaning_owner_cut").notNull().default(1500),
    cleaningWorkerShare: integer("cleaning_worker_share")
      .notNull()
      .default(1500),
    allowsSimonize: boolean("allows_simonize").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("vehicle_categories_car_wash_id_idx").on(table.carWashId),
    index("vehicle_categories_car_wash_size_idx").on(
      table.carWashId,
      table.sizeCategory
    ),
    uniqueIndex("vehicle_categories_car_wash_name_idx").on(
      table.carWashId,
      table.name
    ),
  ]
)

export const vehicles = pgTable(
  "vehicles",
  {
    id: text("id").primaryKey(),
    carWashId: text("car_wash_id")
      .notNull()
      .references(() => carWashes.id, { onDelete: "cascade" }),
    plate: text("plate").notNull(),
    categoryId: text("category_id").references(() => vehicleCategories.id, {
      onDelete: "set null",
    }),
    visitCount: integer("visit_count").notNull().default(0),
    lastVisitAt: timestamp("last_visit_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("vehicles_car_wash_plate_idx").on(table.carWashId, table.plate),
    index("vehicles_plate_idx").on(table.plate),
  ]
)

export const washJobs = pgTable(
  "wash_jobs",
  {
    id: text("id").primaryKey(),
    carWashId: text("car_wash_id")
      .notNull()
      .references(() => carWashes.id, { onDelete: "cascade" }),
    vehicleId: text("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "restrict" }),
    plate: text("plate").notNull(),
    categoryId: text("category_id").references(() => vehicleCategories.id, {
      onDelete: "set null",
    }),
    categoryName: text("category_name").notNull(),
    serviceType: washServiceTypeEnum("service_type").notNull().default("WASH"),
    simonize: boolean("simonize").notNull().default(false),
    simonizePrice: integer("simonize_price").notNull().default(0),
    chargedAmount: integer("charged_amount").notNull(),
    ownerExpectedCut: integer("owner_expected_cut").notNull(),
    settlementMode: settlementModeEnum("settlement_mode").notNull(),
    status: washStatusEnum("status").notNull().default("IN_PROGRESS"),
    paymentStatus: paymentStatusEnum("payment_status")
      .notNull()
      .default("UNPAID"),
    remittedAt: timestamp("remitted_at", { withTimezone: true }),
    notes: text("notes").notNull().default(""),
    customerName: text("customer_name").notNull().default(""),
    customerPhone: text("customer_phone").notNull().default(""),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("wash_jobs_car_wash_started_idx").on(table.carWashId, table.startedAt),
    index("wash_jobs_car_wash_status_idx").on(table.carWashId, table.status),
    index("wash_jobs_car_wash_payment_idx").on(
      table.carWashId,
      table.paymentStatus
    ),
    index("wash_jobs_vehicle_id_idx").on(table.vehicleId),
  ]
)

export const washWorkers = pgTable(
  "wash_workers",
  {
    id: text("id").primaryKey(),
    carWashId: text("car_wash_id")
      .notNull()
      .references(() => carWashes.id, { onDelete: "cascade" }),
    washJobId: text("wash_job_id")
      .notNull()
      .references(() => washJobs.id, { onDelete: "cascade" }),
    workerId: text("worker_id")
      .notNull()
      .references(() => workers.id, { onDelete: "restrict" }),
    shareAmount: integer("share_amount").notNull(),
    settlementStatus: workerSettlementEnum("settlement_status")
      .notNull()
      .default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("wash_workers_job_worker_idx").on(
      table.washJobId,
      table.workerId
    ),
    index("wash_workers_car_wash_id_idx").on(table.carWashId),
    index("wash_workers_worker_id_idx").on(table.workerId),
  ]
)

export const expenses = pgTable(
  "expenses",
  {
    id: text("id").primaryKey(),
    carWashId: text("car_wash_id")
      .notNull()
      .references(() => carWashes.id, { onDelete: "cascade" }),
    type: expenseTypeEnum("type").notNull(),
    customName: text("custom_name").notNull().default(""),
    amount: integer("amount").notNull(),
    workerId: text("worker_id").references(() => workers.id, {
      onDelete: "set null",
    }),
    note: text("note").notNull().default(""),
    occurredOn: text("occurred_on").notNull(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("expenses_car_wash_date_idx").on(table.carWashId, table.occurredOn),
    index("expenses_worker_id_idx").on(table.workerId),
  ]
)

export const equipment = pgTable(
  "equipment",
  {
    id: text("id").primaryKey(),
    carWashId: text("car_wash_id")
      .notNull()
      .references(() => carWashes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tracksReading: boolean("tracks_reading").notNull().default(false),
    readingUnit: text("reading_unit").notNull().default(""),
    readingDecimals: integer("reading_decimals").notNull().default(0),
    readingValue: integer("reading_value"),
    status: equipmentStatusEnum("status").notNull().default("IN_SERVICE"),
    note: text("note").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    updatedByUserId: text("updated_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("equipment_car_wash_id_idx").on(table.carWashId),
    index("equipment_car_wash_active_idx").on(table.carWashId, table.isActive),
  ]
)

export const equipmentEvents = pgTable(
  "equipment_events",
  {
    id: text("id").primaryKey(),
    carWashId: text("car_wash_id")
      .notNull()
      .references(() => carWashes.id, { onDelete: "cascade" }),
    equipmentId: text("equipment_id")
      .notNull()
      .references(() => equipment.id, { onDelete: "cascade" }),
    status: equipmentStatusEnum("status").notNull(),
    note: text("note").notNull().default(""),
    readingValue: integer("reading_value"),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("equipment_events_car_wash_id_idx").on(table.carWashId),
    index("equipment_events_equipment_id_idx").on(table.equipmentId),
    index("equipment_events_equipment_created_idx").on(
      table.equipmentId,
      table.createdAt
    ),
  ]
)

export const carWashesRelations = relations(carWashes, ({ many }) => ({
  users: many(user),
  workers: many(workers),
  categories: many(vehicleCategories),
  vehicles: many(vehicles),
  washJobs: many(washJobs),
  expenses: many(expenses),
  equipment: many(equipment),
  equipmentEvents: many(equipmentEvents),
}))

export const userRelations = relations(user, ({ one, many }) => ({
  carWash: one(carWashes, {
    fields: [user.carWashId],
    references: [carWashes.id],
  }),
  sessions: many(session),
  accounts: many(account),
}))

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}))

export const workersRelations = relations(workers, ({ one, many }) => ({
  carWash: one(carWashes, {
    fields: [workers.carWashId],
    references: [carWashes.id],
  }),
  washWorkers: many(washWorkers),
  expenses: many(expenses),
}))

export const vehicleCategoriesRelations = relations(
  vehicleCategories,
  ({ one, many }) => ({
    carWash: one(carWashes, {
      fields: [vehicleCategories.carWashId],
      references: [carWashes.id],
    }),
    vehicles: many(vehicles),
    washJobs: many(washJobs),
  })
)

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  carWash: one(carWashes, {
    fields: [vehicles.carWashId],
    references: [carWashes.id],
  }),
  category: one(vehicleCategories, {
    fields: [vehicles.categoryId],
    references: [vehicleCategories.id],
  }),
  washJobs: many(washJobs),
}))

export const washJobsRelations = relations(washJobs, ({ one, many }) => ({
  carWash: one(carWashes, {
    fields: [washJobs.carWashId],
    references: [carWashes.id],
  }),
  vehicle: one(vehicles, {
    fields: [washJobs.vehicleId],
    references: [vehicles.id],
  }),
  category: one(vehicleCategories, {
    fields: [washJobs.categoryId],
    references: [vehicleCategories.id],
  }),
  createdBy: one(user, {
    fields: [washJobs.createdByUserId],
    references: [user.id],
  }),
  washWorkers: many(washWorkers),
}))

export const washWorkersRelations = relations(washWorkers, ({ one }) => ({
  carWash: one(carWashes, {
    fields: [washWorkers.carWashId],
    references: [carWashes.id],
  }),
  washJob: one(washJobs, {
    fields: [washWorkers.washJobId],
    references: [washJobs.id],
  }),
  worker: one(workers, {
    fields: [washWorkers.workerId],
    references: [workers.id],
  }),
}))

export const expensesRelations = relations(expenses, ({ one }) => ({
  carWash: one(carWashes, {
    fields: [expenses.carWashId],
    references: [carWashes.id],
  }),
  worker: one(workers, {
    fields: [expenses.workerId],
    references: [workers.id],
  }),
  createdBy: one(user, {
    fields: [expenses.createdByUserId],
    references: [user.id],
  }),
}))

export const equipmentRelations = relations(equipment, ({ one, many }) => ({
  carWash: one(carWashes, {
    fields: [equipment.carWashId],
    references: [carWashes.id],
  }),
  updatedBy: one(user, {
    fields: [equipment.updatedByUserId],
    references: [user.id],
  }),
  events: many(equipmentEvents),
}))

export const equipmentEventsRelations = relations(
  equipmentEvents,
  ({ one }) => ({
    carWash: one(carWashes, {
      fields: [equipmentEvents.carWashId],
      references: [carWashes.id],
    }),
    equipment: one(equipment, {
      fields: [equipmentEvents.equipmentId],
      references: [equipment.id],
    }),
    createdBy: one(user, {
      fields: [equipmentEvents.createdByUserId],
      references: [user.id],
    }),
  })
)

export const schema = {
  carWashes,
  user,
  session,
  account,
  verification,
  workers,
  vehicleCategories,
  vehicles,
  washJobs,
  washWorkers,
  expenses,
  equipment,
  equipmentEvents,
  carWashesRelations,
  userRelations,
  sessionRelations,
  accountRelations,
  workersRelations,
  vehicleCategoriesRelations,
  vehiclesRelations,
  washJobsRelations,
  washWorkersRelations,
  expensesRelations,
  equipmentRelations,
  equipmentEventsRelations,
}
