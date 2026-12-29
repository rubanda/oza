import { describe, expect, it } from "vitest"

import {
  equipmentStatusTone,
  statusBadgeClass,
  statusDotClass,
  statusTextClass,
  washPaymentTone,
  washStatusTone,
  workerStatusTone,
} from "./status"

describe("semantic status tokens and domain mappers", () => {
  it("returns consistent text, badge, and dot classes for each tone", () => {
    expect(statusTextClass("warning")).toBe("text-status-warning")
    expect(statusBadgeClass("warning")).toBe(
      "bg-status-warning-bg text-status-warning"
    )
    expect(statusDotClass("warning")).toBe("bg-status-warning")

    expect(statusTextClass("progress")).toBe("text-status-progress")
    expect(statusBadgeClass("progress")).toBe(
      "bg-status-progress-bg text-status-progress"
    )

    expect(statusTextClass("positive")).toBe("text-status-positive")
    expect(statusBadgeClass("positive")).toBe(
      "bg-status-positive-bg text-status-positive"
    )

    expect(statusTextClass("danger")).toBe("text-status-danger")
    expect(statusBadgeClass("danger")).toBe(
      "bg-status-danger-bg text-status-danger"
    )
  })

  it("maps wash statuses and payments to semantic tones", () => {
    expect(washStatusTone("IN_PROGRESS")).toBe("progress")
    expect(washStatusTone("DONE")).toBe("positive")
    expect(washStatusTone("VOIDED")).toBe("danger")

    expect(
      washPaymentTone({ status: "IN_PROGRESS", paymentStatus: "UNPAID" })
    ).toBe("warning")
    expect(
      washPaymentTone({ status: "DONE", paymentStatus: "CREDIT" })
    ).toBe("warning")
    expect(
      washPaymentTone({ status: "DONE", paymentStatus: "CASH" })
    ).toBe("positive")
    expect(
      washPaymentTone({ status: "DONE", paymentStatus: "MOMO" })
    ).toBe("positive")
    expect(
      washPaymentTone({ status: "VOIDED", paymentStatus: "UNPAID" })
    ).toBe("danger")
  })

  it("maps worker and equipment statuses to semantic tones", () => {
    expect(workerStatusTone("collect")).toBe("warning")
    expect(workerStatusTone("pay")).toBe("warning")
    expect(workerStatusTone("unsettled")).toBe("warning")
    expect(workerStatusTone("idle", true)).toBe("warning")
    expect(workerStatusTone("settled")).toBe("positive")
    expect(workerStatusTone("idle")).toBe("neutral")

    expect(equipmentStatusTone("IN_SERVICE")).toBe("positive")
    expect(equipmentStatusTone("OUT_OF_SERVICE")).toBe("danger")
  })
})
