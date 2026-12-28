import { findVehiclesByPlate } from "@/lib/vehicle-search"
import { getSession } from "@/lib/session"
import { isUserActive } from "@/lib/team"

export async function GET(request: Request) {
  const session = await getSession()
  const carWashId = session?.user.carWashId
  if (!session?.user || !isUserActive(session.user) || !carWashId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const query = new URL(request.url).searchParams.get("q") ?? ""
  const results = await findVehiclesByPlate(carWashId, query)
  return Response.json(results)
}
