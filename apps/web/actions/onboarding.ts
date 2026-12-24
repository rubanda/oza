"use server"

import { eq } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { carWashes, equipment, user, vehicleCategories } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import { DEFAULT_CATEGORIES } from "@/lib/constants"
import { defaultEquipmentRows } from "@/lib/equipment"
import { createId } from "@/lib/ids"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireSession } from "@/lib/session"

const onboardingSchema = z.object({
  name: z.string().trim().min(2).max(80),
  location: z.string().trim().max(120).default(""),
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
      defaultSettlementMode: "PAY_AT_COUNTER",
    })

    await tx
      .update(user)
      .set({
        role: "OWNER",
        carWashId,
        updatedAt: new Date(),
      })
      .where(eq(user.id, session.user.id))

    await tx.insert(vehicleCategories).values(
      DEFAULT_CATEGORIES.map((category) => ({
        id: createId(),
        carWashId,
        ...category,
      }))
    )

    await tx.insert(equipment).values(defaultEquipmentRows(carWashId))
  })

  revalidateDashboard()
  return ok({ carWashId })
}
