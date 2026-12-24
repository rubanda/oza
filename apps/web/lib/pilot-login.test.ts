import { describe, expect, it } from "vitest"

import { shouldShowPilotLogin } from "./pilot-login"

describe("shouldShowPilotLogin", () => {
  it("is off by default", () => {
    expect(shouldShowPilotLogin({ NODE_ENV: "development" })).toBe(false)
    expect(shouldShowPilotLogin({ NODE_ENV: "production" })).toBe(false)
  })

  it("can be opted in only outside production", () => {
    expect(
      shouldShowPilotLogin({
        NODE_ENV: "development",
        SHOW_PILOT_LOGIN: "true",
      })
    ).toBe(true)
    expect(
      shouldShowPilotLogin({
        NODE_ENV: "production",
        SHOW_PILOT_LOGIN: "true",
      })
    ).toBe(false)
  })
})
