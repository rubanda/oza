import { describe, expect, it } from "vitest"

import {
  validateLoginFields,
  validateResetPasswordFields,
  validateSignupFields,
} from "./auth-validation"
import { PASSWORD_TOO_SHORT_MESSAGE } from "./password"

describe("auth validation", () => {
  it("requires an 8-character password on login and signup", () => {
    expect(
      validateLoginFields({ email: "owner@oza.rw", password: "short" }).password
    ).toBe(PASSWORD_TOO_SHORT_MESSAGE)
    expect(
      validateSignupFields({
        name: "Owner",
        email: "owner@oza.rw",
        password: "short",
      }).password
    ).toBe(PASSWORD_TOO_SHORT_MESSAGE)
  })

  it("requires matching passwords on reset", () => {
    expect(
      validateResetPasswordFields({
        password: "longenough",
        confirmPassword: "different",
      }).confirmPassword
    ).toBe("New passwords do not match.")
  })
})
