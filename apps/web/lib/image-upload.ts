export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number]

export const MAX_PROFILE_PHOTO_BYTES = 512 * 1024
export const MAX_PROFILE_PHOTO_SOURCE_BYTES = 8 * 1024 * 1024

const DATA_IMAGE_URL =
  /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/

export function isAllowedImageMimeType(
  value: string
): value is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(value)
}

export function isInlineImageData(value: string | null | undefined) {
  return Boolean(value?.startsWith("data:image/"))
}

export function isHttpImageUrl(value: string | null | undefined) {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:"
  } catch {
    return false
  }
}

export function detectImageMimeType(
  bytes: Uint8Array
): AllowedImageMimeType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg"
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png"
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp"
  }

  return null
}

export function parseDataImageUrl(value: string) {
  const match = DATA_IMAGE_URL.exec(value.trim())
  if (!match?.[1] || !match[2]) return null

  const mimeType = match[1]
  if (!isAllowedImageMimeType(mimeType)) return null

  const bytes = Buffer.from(match[2], "base64")
  if (bytes.length === 0) return null

  const detected = detectImageMimeType(bytes)
  if (detected !== mimeType) return null

  return { mimeType, bytes }
}

export function assertProfilePhotoBytes(
  bytes: Uint8Array,
  declaredType?: string | null
) {
  if (bytes.byteLength === 0) {
    throw new Error("Choose a photo.")
  }
  if (bytes.byteLength > MAX_PROFILE_PHOTO_BYTES) {
    throw new Error("Choose a smaller photo and try again.")
  }

  const detected = detectImageMimeType(bytes)
  if (!detected) {
    throw new Error("Use a JPG, PNG, or WebP photo.")
  }
  if (
    declaredType &&
    declaredType !== "application/octet-stream" &&
    declaredType !== detected
  ) {
    throw new Error("Use a JPG, PNG, or WebP photo.")
  }

  return detected
}
