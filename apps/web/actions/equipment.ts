"use server"

import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { equipment, equipmentEvents } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import { EQUIPMENT_STATUSES } from "@/lib/constants"
import { defaultEquipmentRows, validateEquipmentReading } from "@/lib/equipment"
import { createId } from "@/lib/ids"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireCarWashSession, requireOwnerSession } from "@/lib/session"

const catalogSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1).max(80),
  tracksReading: z.boolean(),
  readingUnit: z.string().trim().max(12).default(""),
  readingDecimals: z.union([z.literal(0), z.literal(1)]),
})

const opsSchema = z.object({
  id: z.string().min(1),
  status: z.enum(EQUIPMENT_STATUSES),
  note: z.string().trim().max(200).default(""),
  readingValue: z.number().int().nullable().optional(),
})

function refreshEquipment() {
  revalidateDashboard()
}

export async function updateEquipmentOps(input: unknown) {
  const { carWashId, user } = await requireCarWashSession()
  const parsed = opsSchema.safeParse(input)
  if (!parsed.success) return fail("Check the equipment update and try again.")

  const [item] = await db
    .select()
    .from(equipment)
    .where(
      and(
        eq(equipment.id, parsed.data.id),
        eq(equipment.carWashId, carWashId),
        eq(equipment.isActive, true)
      )
    )
    .limit(1)

  if (!item) return fail("Equipment not found.")

  if (parsed.data.status === "OUT_OF_SERVICE" && !parsed.data.note) {
    return fail("Add a note explaining why this item is out of service.")
  }

  const readingValue =
    parsed.data.readingValue === undefined
      ? item.readingValue
      : parsed.data.readingValue

  const readingError = validateEquipmentReading({
    tracksReading: item.tracksReading,
    readingUnit: item.readingUnit,
    readingDecimals: item.readingDecimals,
    readingValue: item.tracksReading ? readingValue : null,
  })
  if (readingError) return fail(readingError)

  const nextReading = item.tracksReading ? readingValue : null
  const now = new Date()

  await db.transaction(async (tx) => {
    const [existingEvent] = await tx
      .select({ id: equipmentEvents.id })
      .from(equipmentEvents)
      .where(
        and(
          eq(equipmentEvents.equipmentId, item.id),
          eq(equipmentEvents.carWashId, carWashId)
        )
      )
      .limit(1)

    if (
      !existingEvent &&
      (item.note ||
        item.status === "OUT_OF_SERVICE" ||
        item.readingValue != null)
    ) {
      await tx.insert(equipmentEvents).values({
        id: createId(),
        carWashId,
        equipmentId: item.id,
        status: item.status,
        note: item.note,
        readingValue: item.readingValue,
        createdByUserId: item.updatedByUserId,
        createdAt: item.updatedAt,
      })
    }

    await tx.insert(equipmentEvents).values({
      id: createId(),
      carWashId,
      equipmentId: item.id,
      status: parsed.data.status,
      note: parsed.data.note,
      readingValue: nextReading ?? null,
      createdByUserId: user.id,
      createdAt: now,
    })

    await tx
      .update(equipment)
      .set({
        status: parsed.data.status,
        note: parsed.data.note,
        readingValue: nextReading,
        updatedByUserId: user.id,
        updatedAt: now,
      })
      .where(and(eq(equipment.id, item.id), eq(equipment.carWashId, carWashId)))
  })

  refreshEquipment()
  return ok(undefined)
}

export async function saveEquipment(input: unknown) {
  const { carWashId, user } = await requireOwnerSession()
  const parsed = catalogSchema.safeParse(input)
  if (!parsed.success) return fail("Check the equipment details and try again.")

  const readingUnit = parsed.data.tracksReading ? parsed.data.readingUnit : ""
  const readingDecimals = parsed.data.tracksReading
    ? parsed.data.readingDecimals
    : 0

  if (parsed.data.tracksReading && !readingUnit) {
    return fail("Add a unit for this reading.")
  }

  if (parsed.data.id) {
    const [item] = await db
      .select()
      .from(equipment)
      .where(
        and(
          eq(equipment.id, parsed.data.id),
          eq(equipment.carWashId, carWashId),
          eq(equipment.isActive, true)
        )
      )
      .limit(1)

    if (!item) return fail("Equipment not found.")

    const nextReading =
      parsed.data.tracksReading && item.tracksReading ? item.readingValue : null
    const readingError = validateEquipmentReading({
      tracksReading: parsed.data.tracksReading,
      readingUnit,
      readingDecimals,
      readingValue: nextReading,
    })
    if (readingError) return fail(readingError)

    const updated = await db
      .update(equipment)
      .set({
        name: parsed.data.name,
        tracksReading: parsed.data.tracksReading,
        readingUnit,
        readingDecimals,
        readingValue: nextReading,
        updatedByUserId: user.id,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(equipment.id, parsed.data.id),
          eq(equipment.carWashId, carWashId)
        )
      )
      .returning({ id: equipment.id })

    if (!updated[0]) return fail("Equipment not found.")
  } else {
    await db.insert(equipment).values({
      id: createId(),
      carWashId,
      name: parsed.data.name,
      tracksReading: parsed.data.tracksReading,
      readingUnit,
      readingDecimals,
      updatedByUserId: user.id,
    })
  }

  refreshEquipment()
  return ok(undefined)
}

export async function deactivateEquipment(id: string) {
  const { carWashId, user } = await requireOwnerSession()
  const parsed = z.string().min(1).safeParse(id)
  if (!parsed.success) return fail("Equipment not found.")

  const updated = await db
    .update(equipment)
    .set({
      isActive: false,
      updatedByUserId: user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(equipment.id, parsed.data),
        eq(equipment.carWashId, carWashId),
        eq(equipment.isActive, true)
      )
    )
    .returning({ id: equipment.id })

  if (!updated[0]) return fail("Equipment not found.")

  refreshEquipment()
  return ok(undefined)
}

export async function addStandardEquipmentKit() {
  const { carWashId, user } = await requireOwnerSession()

  const [existing] = await db
    .select({ id: equipment.id })
    .from(equipment)
    .where(eq(equipment.carWashId, carWashId))
    .limit(1)

  if (existing) return fail("This car wash already has equipment.")

  await db.insert(equipment).values(
    defaultEquipmentRows(carWashId).map((item) => ({
      ...item,
      updatedByUserId: user.id,
    }))
  )

  refreshEquipment()
  return ok(undefined)
}
