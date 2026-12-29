import { and, desc, eq, ilike } from "drizzle-orm"

import { db } from "@/db"
import { vehicleCategories, vehicles } from "@/db/schema"
import { normalizePlate } from "@/lib/plate"

export type VehicleSearchHit = {
  id: string
  plate: string
  categoryId: string | null
  visitCount: number
  categoryName: string | null
}

export async function findVehiclesByPlate(
  carWashId: string,
  query: string
): Promise<VehicleSearchHit[]> {
  const plate = normalizePlate(query)
  if (plate.length < 2) return []

  return db
    .select({
      id: vehicles.id,
      plate: vehicles.plate,
      categoryId: vehicles.categoryId,
      visitCount: vehicles.visitCount,
      categoryName: vehicleCategories.name,
    })
    .from(vehicles)
    .leftJoin(vehicleCategories, eq(vehicles.categoryId, vehicleCategories.id))
    .where(
      and(eq(vehicles.carWashId, carWashId), ilike(vehicles.plate, `${plate}%`))
    )
    .orderBy(desc(vehicles.lastVisitAt), desc(vehicles.visitCount))
    .limit(5)
}
