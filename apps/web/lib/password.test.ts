import { describe, expect, it } from "vitest"

import {
  isPasswordLongEnough,
  passwordLengthError,
  PASSWORD_TOO_SHORT_MESSAGE,
} from "./password"

describe("passwordLengthError", () => {
  it("rejects passwords shorter than 8 characters", () => {
    expect(passwordLengthError("1234567")).toBe(PASSWORD_TOO_SHORT_MESSAGE)
    expect(isPasswordLongEnough("1234567")).toBe(false)
  })

  it("accepts passwords with at least 8 characters", () => {
    expect(passwordLengthError("12345678")).toBeNull()
    expect(isPasswordLongEnough("OzaPilot2026!")).toBe(true)
  })
})
