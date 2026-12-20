import { splitAmount } from "@/lib/money"

type WorkerShareInput = {
  id: string
  commissionType: "DEFAULT" | "PERCENT" | "FIXED"
  commissionValue: number
}

export function calculateWorkerShares(options: {
  workers: WorkerShareInput[]
  chargedAmount: number
  ownerExpectedCut: number
  workerDefaultShare: number
  settlementMode: "OWNER_CUT" | "PAY_AT_COUNTER"
}) {
  const { workers, chargedAmount, ownerExpectedCut, workerDefaultShare } =
    options

  if (workers.length === 0) return []

  const defaultPool =
    options.settlementMode === "OWNER_CUT"
      ? Math.max(0, chargedAmount - ownerExpectedCut)
      : workerDefaultShare
  const defaultShares = splitAmount(defaultPool, workers.length)

  return workers.map((worker, index) => {
    if (worker.commissionType === "FIXED") {
      return { workerId: worker.id, shareAmount: worker.commissionValue }
    }
    if (worker.commissionType === "PERCENT") {
      return {
        workerId: worker.id,
        shareAmount: Math.round((chargedAmount * worker.commissionValue) / 100),
      }
    }
    return {
      workerId: worker.id,
      shareAmount: defaultShares[index] ?? 0,
    }
  })
}
