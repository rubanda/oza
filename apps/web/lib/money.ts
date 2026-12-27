const rwfFormatter = new Intl.NumberFormat("en-RW")

export function formatAmount(amount: number) {
  return rwfFormatter.format(amount)
}

export function formatRwf(amount: number) {
  return `${formatAmount(amount)} RWF`
}

export function parseRwfInput(value: string) {
  const digits = value.replace(/[^\d]/g, "")
  if (!digits) return 0
  return Number.parseInt(digits, 10)
}

export function splitAmount(total: number, parts: number) {
  if (parts <= 0) return []
  const base = Math.floor(total / parts)
  const remainder = total - base * parts
  return Array.from({ length: parts }, (_, index) =>
    index < remainder ? base + 1 : base
  )
}
