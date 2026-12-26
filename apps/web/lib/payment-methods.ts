import {
  CONFIGURABLE_PAYMENT_METHODS,
  DEFAULT_ENABLED_PAYMENT_METHODS,
  PAYMENT_LABELS,
} from "@/lib/constants"

export type ConfigurablePaymentMethod =
  (typeof CONFIGURABLE_PAYMENT_METHODS)[number]

export type WashPaymentOption =
  | "UNPAID"
  | ConfigurablePaymentMethod

const CONFIGURABLE = new Set<string>(CONFIGURABLE_PAYMENT_METHODS)

export function parseEnabledPaymentMethods(
  raw: string | null | undefined
): ConfigurablePaymentMethod[] {
  const parsed = (raw ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value): value is ConfigurablePaymentMethod =>
      CONFIGURABLE.has(value)
    )

  const unique = CONFIGURABLE_PAYMENT_METHODS.filter((method) =>
    parsed.includes(method)
  )

  return unique.length > 0 ? unique : [...DEFAULT_ENABLED_PAYMENT_METHODS]
}

export function serializeEnabledPaymentMethods(
  methods: readonly string[]
): string {
  return parseEnabledPaymentMethods(methods.join(",")).join(",")
}

export function paymentMethodLabel(method: WashPaymentOption) {
  if (method === "AIRTEL_MONEY") return "Airtel"
  return PAYMENT_LABELS[method]
}

export function washPaymentOptions(
  enabled: readonly ConfigurablePaymentMethod[],
  current?: string | null
): { value: WashPaymentOption; label: string }[] {
  const values: WashPaymentOption[] = ["UNPAID"]
  for (const method of CONFIGURABLE_PAYMENT_METHODS) {
    if (enabled.includes(method) || current === method) {
      values.push(method)
    }
  }
  return values.map((value) => ({
    value,
    label: paymentMethodLabel(value),
  }))
}

export function isPaymentMethodAllowed(
  method: string,
  enabled: readonly ConfigurablePaymentMethod[],
  current?: string | null
) {
  if (method === "UNPAID" || method === "REMITTED") return true
  if (current && method === current) return true
  return enabled.includes(method as ConfigurablePaymentMethod)
}
