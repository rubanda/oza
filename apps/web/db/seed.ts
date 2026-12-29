import "dotenv/config"

import { and, eq } from "drizzle-orm"

import { db } from "./index"
import {
  carWashes,
  equipment,
  user,
  vehicleCategories,
  workers,
} from "./schema"
import { auth } from "../lib/auth"
import { defaultEquipmentRows } from "../lib/equipment"
import { createId } from "../lib/ids"
import {
  defaultVehicleCategoryRows,
  type TierPricing,
  type VehicleSizeCategory,
} from "../lib/vehicle-catalog"

const OWNER_EMAIL = "owner@oza.rw"
const OWNER_PASSWORD = "OzaPilot2026!"

const GENERIC_TIER_BY_NAME: Record<string, VehicleSizeCategory> = {
  "small car": "SMALL",
  suv: "MIDDLE",
  "big truck": "BIG",
}

async function seedVehicleCatalogForCarWash(carWashId: string) {
  const existingCategories = await db
    .select({
      name: vehicleCategories.name,
      basePrice: vehicleCategories.basePrice,
      ownerCutAmount: vehicleCategories.ownerCutAmount,
      workerDefaultShare: vehicleCategories.workerDefaultShare,
      cleaningPrice: vehicleCategories.cleaningPrice,
      cleaningOwnerCut: vehicleCategories.cleaningOwnerCut,
      cleaningWorkerShare: vehicleCategories.cleaningWorkerShare,
      allowsSimonize: vehicleCategories.allowsSimonize,
    })
    .from(vehicleCategories)
    .where(
      and(
        eq(vehicleCategories.carWashId, carWashId),
        eq(vehicleCategories.isActive, true)
      )
    )

  const overrides: Partial<Record<VehicleSizeCategory, TierPricing>> = {}
  for (const row of existingCategories) {
    const size = GENERIC_TIER_BY_NAME[row.name.trim().toLowerCase()]
    if (size) {
      overrides[size] = {
        basePrice: row.basePrice,
        ownerCutAmount: row.ownerCutAmount,
        workerDefaultShare: row.workerDefaultShare,
        cleaningPrice: row.cleaningPrice,
        cleaningOwnerCut: row.cleaningOwnerCut,
        cleaningWorkerShare: row.cleaningWorkerShare,
        allowsSimonize: row.allowsSimonize,
      }
    }
  }

  await db
    .insert(vehicleCategories)
    .values(defaultVehicleCategoryRows(carWashId, overrides))
    .onConflictDoNothing({
      target: [vehicleCategories.carWashId, vehicleCategories.name],
    })
}

async function seedVehicleCatalogForExistingCarWashes() {
  const allCarWashes = await db.select({ id: carWashes.id }).from(carWashes)
  for (const row of allCarWashes) {
    await seedVehicleCatalogForCarWash(row.id)
  }
  return allCarWashes.length
}

async function seed() {
  const existing = await db.query.user.findFirst({
    where: eq(user.email, OWNER_EMAIL),
  })

  if (existing) {
    const count = await seedVehicleCatalogForExistingCarWashes()
    console.log(
      `Seed already applied. Ensured vehicle catalog for ${count} car wash${count === 1 ? "" : "es"}. Owner login: ${OWNER_EMAIL}`
    )
    return
  }

  const carWashId = createId()
  await db.insert(carWashes).values({
    id: carWashId,
    name: "Oza Pilot Kigali",
    location: "Kigali",
    defaultSettlementMode: "PAY_AT_COUNTER",
  })

  const signUp = await auth.api.signUpEmail({
    body: {
      name: "Oza Owner",
      email: OWNER_EMAIL,
      password: OWNER_PASSWORD,
    },
  })

  if (!signUp?.user?.id) {
    throw new Error("Failed to create owner account")
  }

  await db
    .update(user)
    .set({
      role: "OWNER",
      carWashId,
      emailVerified: true,
    })
    .where(eq(user.id, signUp.user.id))

  await db.insert(workers).values([
    {
      id: createId(),
      carWashId,
      name: "Jean Bosco",
      phone: "0780000001",
      commissionType: "DEFAULT",
      commissionValue: 0,
    },
    {
      id: createId(),
      carWashId,
      name: "Aline Uwase",
      phone: "0780000002",
      commissionType: "DEFAULT",
      commissionValue: 0,
    },
    {
      id: createId(),
      carWashId,
      name: "Eric Niyonsenga",
      phone: "0780000003",
      commissionType: "PERCENT",
      commissionValue: 40,
    },
  ])

  await seedVehicleCatalogForCarWash(carWashId)

  await db.insert(equipment).values(defaultEquipmentRows(carWashId))

  console.log("Seeded Oza Pilot Kigali")
  console.log(`Owner login: ${OWNER_EMAIL} / ${OWNER_PASSWORD}`)
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
