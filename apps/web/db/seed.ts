import "dotenv/config"

import { eq } from "drizzle-orm"

import { db } from "./index"
import {
  carWashes,
  equipment,
  user,
  vehicleCategories,
  workers,
} from "./schema"
import { auth } from "../lib/auth"
import { DEFAULT_CATEGORIES } from "../lib/constants"
import { defaultEquipmentRows } from "../lib/equipment"
import { createId } from "../lib/ids"

const OWNER_EMAIL = "owner@oza.rw"
const OWNER_PASSWORD = "OzaPilot2026!"

async function seed() {
  const existing = await db.query.user.findFirst({
    where: eq(user.email, OWNER_EMAIL),
  })

  if (existing) {
    console.log("Seed already applied. Owner login: owner@oza.rw")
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

  await db.insert(vehicleCategories).values(
    DEFAULT_CATEGORIES.map((category) => ({
      id: createId(),
      carWashId,
      ...category,
    }))
  )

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
