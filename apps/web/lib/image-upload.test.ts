import { describe, expect, it } from "vitest"

import {
  MAX_PROFILE_PHOTO_BYTES,
  assertProfilePhotoBytes,
  detectImageMimeType,
  isHttpImageUrl,
  isInlineImageData,
  parseDataImageUrl,
} from "./image-upload"

const JPEG_BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
])
const WEBP_BYTES = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
])

describe("image upload helpers", () => {
  it("detects jpeg, png, and webp magic bytes", () => {
    expect(detectImageMimeType(JPEG_BYTES)).toBe("image/jpeg")
    expect(detectImageMimeType(PNG_BYTES)).toBe("image/png")
    expect(detectImageMimeType(WEBP_BYTES)).toBe("image/webp")
    expect(detectImageMimeType(Uint8Array.from([0x00, 0x01]))).toBeNull()
  })

  it("parses a matching data URL and rejects mismatched bytes", () => {
    const jpegUrl = `data:image/jpeg;base64,${Buffer.from(JPEG_BYTES).toString("base64")}`
    expect(parseDataImageUrl(jpegUrl)?.mimeType).toBe("image/jpeg")
    expect(
      parseDataImageUrl(
        `data:image/png;base64,${Buffer.from(JPEG_BYTES).toString("base64")}`
      )
    ).toBeNull()
  })

  it("rejects oversized or unsupported profile photos", () => {
    expect(() =>
      assertProfilePhotoBytes(JPEG_BYTES, "image/jpeg")
    ).not.toThrow()
    expect(() =>
      assertProfilePhotoBytes(new Uint8Array(MAX_PROFILE_PHOTO_BYTES + 1))
    ).toThrow("Choose a smaller photo and try again.")
    expect(() =>
      assertProfilePhotoBytes(Uint8Array.from([0x00, 0x01, 0x02]), "image/jpeg")
    ).toThrow("Use a JPG, PNG, or WebP photo.")
  })

  it("distinguishes inline image data from hosted URLs", () => {
    expect(isInlineImageData("data:image/jpeg;base64,abc")).toBe(true)
    expect(isInlineImageData("https://res.cloudinary.com/demo/image.jpg")).toBe(
      false
    )
    expect(isHttpImageUrl("https://res.cloudinary.com/demo/image.jpg")).toBe(
      true
    )
    expect(isHttpImageUrl("data:image/jpeg;base64,abc")).toBe(false)
  })
})
