import {
  MAX_PROFILE_PHOTO_SOURCE_BYTES,
  isAllowedImageMimeType,
} from "@/lib/image-upload"

const PHOTO_SIZE = 256

export async function fileToProfilePhoto(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a photo.")
  }
  if (file.size > MAX_PROFILE_PHOTO_SOURCE_BYTES) {
    throw new Error("Choose a photo under 8 MB.")
  }

  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement("canvas")
  canvas.width = PHOTO_SIZE
  canvas.height = PHOTO_SIZE
  const context = canvas.getContext("2d")
  if (!context) {
    bitmap.close()
    throw new Error("Could not read that photo.")
  }

  const scale = Math.max(PHOTO_SIZE / bitmap.width, PHOTO_SIZE / bitmap.height)
  const width = bitmap.width * scale
  const height = bitmap.height * scale
  context.drawImage(
    bitmap,
    (PHOTO_SIZE - width) / 2,
    (PHOTO_SIZE - height) / 2,
    width,
    height
  )
  bitmap.close()

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (nextBlob) => {
        if (!nextBlob) {
          reject(new Error("Could not read that photo."))
          return
        }
        resolve(nextBlob)
      },
      "image/jpeg",
      0.84
    )
  })

  if (!isAllowedImageMimeType(blob.type) && blob.type !== "image/jpeg") {
    throw new Error("Could not read that photo.")
  }

  return blob
}
