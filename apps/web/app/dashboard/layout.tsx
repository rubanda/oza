import { DashboardShell } from "@/components/dashboard-shell"
import { getCarWash, getDashboardNavCounts } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export const dynamic = "force-dynamic"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { carWashId, isOwner, user } = await requireCarWashSession()
  const [carWash, counts] = await Promise.all([
    getCarWash(carWashId),
    getDashboardNavCounts(carWashId),
  ])

  return (
    <DashboardShell
      branchName={carWash?.name ?? "Oza"}
      location={carWash?.location || "Rwanda"}
      userName={user.name}
      userImage={user.image ?? null}
      role={isOwner ? "Owner" : "Manager"}
      counts={counts}
    >
      {children}
    </DashboardShell>
  )
}
