import { describe, expect, it } from "vitest"

import {
  isPaymentMethodAllowed,
  parseEnabledPaymentMethods,
  serializeEnabledPaymentMethods,
  washPaymentOptions,
} from "@/lib/payment-methods"

describe("payment methods", () => {
  it("falls back to the default methods when settings are empty", () => {
    expect(parseEnabledPaymentMethods("")).toEqual([
      "CASH",
      "MOMO",
      "AIRTEL_MONEY",
    ])
  })

  it("keeps a stable unique order when serializing", () => {
    expect(serializeEnabledPaymentMethods(["CREDIT", "CASH", "CASH"])).toBe(
      "CASH,CREDIT"
    )
  })

  it("always offers unpaid and keeps a disabled method on an existing wash", () => {
    expect(washPaymentOptions(["CASH"]).map((option) => option.value)).toEqual([
      "UNPAID",
      "CASH",
    ])
    expect(
      washPaymentOptions(["CASH"], "MOMO").map((option) => option.value)
    ).toEqual(["UNPAID", "CASH", "MOMO"])
  })

  it("allows unpaid, remitted, enabled methods, and the current recorded method", () => {
    expect(isPaymentMethodAllowed("UNPAID", ["CASH"])).toBe(true)
    expect(isPaymentMethodAllowed("MOMO", ["CASH"])).toBe(false)
    expect(isPaymentMethodAllowed("MOMO", ["CASH"], "MOMO")).toBe(true)
    expect(isPaymentMethodAllowed("CASH", ["CASH"])).toBe(true)
  })
})
