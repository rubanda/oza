export function normalizePlate(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "")
}

export function formatPlate(value: string) {
  const plate = normalizePlate(value)
  const rwanda = plate.match(/^([A-Z]{3})(\d{3})([A-Z])$/)
  if (rwanda) {
    return `${rwanda[1]} ${rwanda[2]} ${rwanda[3]}`
  }
  return plate
}
