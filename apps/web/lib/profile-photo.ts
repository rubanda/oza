const PHOTO_SIZE = 256
const MAX_SOURCE_BYTES = 8 * 1024 * 1024

export async function fileToProfilePhoto(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a photo.")
  }
  if (file.size > MAX_SOURCE_BYTES) {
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

  return canvas.toDataURL("image/jpeg", 0.84)
}
