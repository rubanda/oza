"use server"

import { eq } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { carWashes, equipment, user, vehicleCategories } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import { defaultEquipmentRows } from "@/lib/equipment"
import { createId } from "@/lib/ids"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireSession } from "@/lib/session"
import { defaultVehicleCategoryRows } from "@/lib/vehicle-catalog"

const onboardingSchema = z.object({
  name: z.string().trim().min(2).max(80),
  location: z.string().trim().max(120).default(""),
  defaultSettlementMode: z
    .enum(["OWNER_CUT", "PAY_AT_COUNTER"])
    .default("PAY_AT_COUNTER"),
  settlementPeriod: z.enum(["DAILY", "WEEKLY", "MONTHLY"]).default("DAILY"),
  creditWashPolicy: z
    .enum(["EXCLUDE_UNTIL_PAID", "WORKER_RESPONSIBLE"])
    .default("EXCLUDE_UNTIL_PAID"),
})

export async function completeOnboarding(input: unknown) {
  const session = await requireSession()
  if (session.user.carWashId) {
    return ok({ carWashId: session.user.carWashId })
  }

  const parsed = onboardingSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Enter a car wash name to continue.")
  }

  const carWashId = createId()

  await db.transaction(async (tx) => {
    await tx.insert(carWashes).values({
      id: carWashId,
      name: parsed.data.name,
      location: parsed.data.location,
      defaultSettlementMode: parsed.data.defaultSettlementMode,
      settlementPeriod: parsed.data.settlementPeriod,
      creditWashPolicy: parsed.data.creditWashPolicy,
    })

    await tx
      .update(user)
      .set({
        role: "OWNER",
        carWashId,
        updatedAt: new Date(),
      })
      .where(eq(user.id, session.user.id))

    await tx
      .insert(vehicleCategories)
      .values(defaultVehicleCategoryRows(carWashId))

    await tx.insert(equipment).values(defaultEquipmentRows(carWashId))
  })

  revalidateDashboard()
  return ok({ carWashId })
}
