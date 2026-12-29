import { NewWashForm } from "@/components/new-wash-form"
import { DEFAULT_SIMONIZE_PRICING } from "@/lib/constants"
import { parseEnabledPaymentMethods } from "@/lib/payment-methods"
import { getNewWashPageData, getOutOfServiceEquipment } from "@/lib/queries"
import { requireCarWashSession } from "@/lib/session"

export default async function NewWashPage() {
  const { carWashId } = await requireCarWashSession()
  const [data, outOfService] = await Promise.all([
    getNewWashPageData(carWashId),
    getOutOfServiceEquipment(carWashId),
  ])

  if (!data.carWash) {
    return <p>Car wash not found.</p>
  }

  if (data.categories.length === 0) {
    return <p>Add a vehicle category in Settings before logging washes.</p>
  }

  return (
    <NewWashForm
      categories={data.categories.map((category) => ({
        id: category.id,
        name: category.name,
        make: category.make,
        model: category.model,
        sizeCategory: category.sizeCategory,
        typicalCapacityOrBody: category.typicalCapacityOrBody,
        vehicleType: category.vehicleType,
        basePrice: category.basePrice,
        ownerCutAmount: category.ownerCutAmount,
        workerDefaultShare: category.workerDefaultShare,
        cleaningPrice: category.cleaningPrice,
        cleaningOwnerCut: category.cleaningOwnerCut,
        cleaningWorkerShare: category.cleaningWorkerShare,
        allowsSimonize: category.allowsSimonize,
        uses: category.uses,
      }))}
      workers={data.workers.map((worker) => ({
        id: worker.id,
        name: worker.name,
        commissionType: worker.commissionType,
        commissionValue: worker.commissionValue,
        activeJobs: worker.activeJobs,
      }))}
      recentVehicles={data.recentVehicles}
      suggestedWorkerIds={data.suggestedWorkerIds}
      defaultSettlementMode={data.carWash.defaultSettlementMode}
      simonizePricing={{
        simonizePrice:
          data.carWash.simonizePrice ?? DEFAULT_SIMONIZE_PRICING.simonizePrice,
        simonizeOwnerCut:
          data.carWash.simonizeOwnerCut ??
          DEFAULT_SIMONIZE_PRICING.simonizeOwnerCut,
        simonizeWorkerShare:
          data.carWash.simonizeWorkerShare ??
          DEFAULT_SIMONIZE_PRICING.simonizeWorkerShare,
      }}
      outOfService={outOfService}
      enabledPaymentMethods={parseEnabledPaymentMethods(
        data.carWash.enabledPaymentMethods
      )}
    />
  )
}
