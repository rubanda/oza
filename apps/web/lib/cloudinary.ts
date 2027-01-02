import { v2 as cloudinary } from "cloudinary"

import { isInlineImageData } from "@/lib/image-upload"

const PROFILE_PHOTO_FOLDER = "oza/avatars"

export function readCloudinaryUrl(
  env: NodeJS.Dict<string> = process.env
): string | null {
  const value = env.CLOUDINARY_URL?.trim() ?? ""
  if (!value) return null
  if (!value.startsWith("cloudinary://")) {
    throw new Error(
      "CLOUDINARY_URL must use the cloudinary://API_KEY:API_SECRET@CLOUD_NAME format."
    )
  }
  return value
}

export function requireCloudinaryUrl(env: NodeJS.Dict<string> = process.env) {
  const value = readCloudinaryUrl(env)
  if (!value) {
    throw new Error("CLOUDINARY_URL is not set.")
  }
  return value
}

export function isCloudinaryConfigured(env: NodeJS.Dict<string> = process.env) {
  try {
    return Boolean(readCloudinaryUrl(env))
  } catch {
    return false
  }
}

function configureCloudinary() {
  requireCloudinaryUrl()
  const config = cloudinary.config()
  if (!config.cloud_name || !config.api_key || !config.api_secret) {
    throw new Error("CLOUDINARY_URL is missing Cloudinary credentials.")
  }
}

export function profilePhotoPublicId(userId: string) {
  return `${PROFILE_PHOTO_FOLDER}/${userId}`
}

export async function uploadProfilePhoto(userId: string, bytes: Buffer) {
  configureCloudinary()

  const uploaded = await new Promise<{ secure_url?: string }>(
    (resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: PROFILE_PHOTO_FOLDER,
          public_id: userId,
          overwrite: true,
          invalidate: true,
          resource_type: "image",
        },
        (error, result) => {
          if (error || !result) {
            reject(error ?? new Error("Cloudinary upload failed."))
            return
          }
          resolve(result)
        }
      )
      stream.end(bytes)
    }
  )

  if (!uploaded.secure_url) {
    throw new Error("Cloudinary did not return an image URL.")
  }

  return uploaded.secure_url
}

export async function deleteProfilePhoto(userId: string) {
  if (!isCloudinaryConfigured()) return

  configureCloudinary()
  await cloudinary.uploader.destroy(profilePhotoPublicId(userId), {
    resource_type: "image",
    invalidate: true,
  })
}

export function shouldMigrateProfileImage(image: string | null | undefined) {
  return isInlineImageData(image)
}
