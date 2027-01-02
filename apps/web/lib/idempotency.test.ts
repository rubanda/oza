import { afterEach, describe, expect, it } from "vitest"

import {
  claimIdempotencyKey,
  resetIdempotencyKeysForTests,
} from "@/lib/idempotency"

describe("claimIdempotencyKey", () => {
  afterEach(() => {
    resetIdempotencyKeysForTests()
  })

  it("allows the first claim and rejects a duplicate within the TTL", () => {
    expect(claimIdempotencyKey("advance:w1:500")).toEqual({
      claimed: true,
      duplicate: false,
    })
    expect(claimIdempotencyKey("advance:w1:500")).toEqual({
      claimed: false,
      duplicate: true,
    })
  })

  it("treats a missing key as always claimed", () => {
    expect(claimIdempotencyKey(undefined)).toEqual({
      claimed: true,
      duplicate: false,
    })
    expect(claimIdempotencyKey("")).toEqual({
      claimed: true,
      duplicate: false,
    })
  })

  it("allows distinct keys", () => {
    expect(claimIdempotencyKey("a").claimed).toBe(true)
    expect(claimIdempotencyKey("b").claimed).toBe(true)
  })
})
