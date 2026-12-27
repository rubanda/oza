import { describe, expect, it } from "vitest"

import { isUserActive, normalizeEmail, teamRoleLabel } from "./team"

describe("team helpers", () => {
  it("normalizes emails and labels roles", () => {
    expect(normalizeEmail("  Manager@Oza.RW ")).toBe("manager@oza.rw")
    expect(teamRoleLabel("OWNER")).toBe("Owner")
    expect(teamRoleLabel("MANAGER")).toBe("Manager")
  })

  it("treats a missing active flag as active", () => {
    expect(isUserActive({})).toBe(true)
    expect(isUserActive({ isActive: true })).toBe(true)
    expect(isUserActive({ isActive: false })).toBe(false)
  })
})
