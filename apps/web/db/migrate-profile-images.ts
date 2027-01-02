import "dotenv/config"

import { eq, like } from "drizzle-orm"

import { db } from "./index"
import { user } from "./schema"
import {
  requireCloudinaryUrl,
  shouldMigrateProfileImage,
  uploadProfilePhoto,
} from "../lib/cloudinary"
import { parseDataImageUrl } from "../lib/image-upload"

const dryRun = process.argv.includes("--dry-run")

async function migrateProfileImages() {
  requireCloudinaryUrl()

  const rows = await db
    .select({
      id: user.id,
      email: user.email,
      image: user.image,
    })
    .from(user)
    .where(like(user.image, "data:image/%"))

  let migrated = 0
  let skipped = 0
  let failed = 0

  for (const row of rows) {
    if (!shouldMigrateProfileImage(row.image) || !row.image) {
      skipped += 1
      continue
    }

    const parsed = parseDataImageUrl(row.image)
    if (!parsed) {
      failed += 1
      console.error(`Skipped ${row.email}: stored photo is not a valid image.`)
      continue
    }

    if (dryRun) {
      migrated += 1
      console.log(`Would migrate photo for ${row.email}`)
      continue
    }

    try {
      const image = await uploadProfilePhoto(row.id, parsed.bytes)
      await db.update(user).set({ image }).where(eq(user.id, row.id))
      migrated += 1
      console.log(`Migrated photo for ${row.email}`)
    } catch (error) {
      failed += 1
      const message = error instanceof Error ? error.message : "upload failed"
      console.error(`Could not migrate photo for ${row.email}: ${message}`)
    }
  }

  console.log(
    `${dryRun ? "Dry run complete" : "Migration complete"}: ${migrated} migrated, ${skipped} skipped, ${failed} failed.`
  )

  if (failed > 0) {
    process.exitCode = 1
  }
}

migrateProfileImages()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
