import { describe, expect, it } from "vitest"

import {
  isCloudinaryConfigured,
  profilePhotoPublicId,
  readCloudinaryUrl,
  requireCloudinaryUrl,
  shouldMigrateProfileImage,
} from "./cloudinary"

describe("Cloudinary configuration", () => {
  it("reads a well-formed CLOUDINARY_URL", () => {
    expect(
      readCloudinaryUrl({
        CLOUDINARY_URL: "cloudinary://key:secret@cloud",
      })
    ).toBe("cloudinary://key:secret@cloud")
    expect(readCloudinaryUrl({})).toBeNull()
  })

  it("rejects a malformed CLOUDINARY_URL without echoing the value", () => {
    expect(() =>
      readCloudinaryUrl({ CLOUDINARY_URL: "https://example.com" })
    ).toThrow("CLOUDINARY_URL must use the cloudinary://")
    expect(() => requireCloudinaryUrl({})).toThrow("CLOUDINARY_URL is not set.")
    expect(isCloudinaryConfigured({ CLOUDINARY_URL: "not-a-url" })).toBe(false)
  })

  it("migrates only inline base64 profile photos", () => {
    expect(shouldMigrateProfileImage("data:image/jpeg;base64,abc")).toBe(true)
    expect(
      shouldMigrateProfileImage("https://res.cloudinary.com/demo/avatar.jpg")
    ).toBe(false)
    expect(shouldMigrateProfileImage(null)).toBe(false)
    expect(profilePhotoPublicId("user_123")).toBe("oza/avatars/user_123")
  })
})
