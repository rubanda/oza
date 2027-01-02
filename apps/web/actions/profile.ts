"use server"

import { headers } from "next/headers"
import { z } from "zod"

import { fail, ok } from "@/lib/action-result"
import { auth } from "@/lib/auth"
import {
  deleteProfilePhoto as deleteCloudinaryProfilePhoto,
  uploadProfilePhoto as uploadCloudinaryProfilePhoto,
} from "@/lib/cloudinary"
import { assertProfilePhotoBytes } from "@/lib/image-upload"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireCarWashSession } from "@/lib/session"

const nameSchema = z.string().trim().min(2).max(80)

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
})

function refreshProfile() {
  revalidateDashboard()
}

function authErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === "object") {
    const code =
      "body" in error &&
      error.body &&
      typeof error.body === "object" &&
      "code" in error.body
        ? String(error.body.code)
        : "code" in error
          ? String(error.code)
          : ""
    if (code === "INVALID_PASSWORD") return "Current password is incorrect."
    if (
      "message" in error &&
      typeof error.message === "string" &&
      error.message
    ) {
      return error.message
    }
  }
  return fallback
}

function uploadErrorMessage(error: unknown) {
  if (
    error instanceof Error &&
    error.message === "CLOUDINARY_URL is not set."
  ) {
    return "Photo storage is not configured."
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return "Could not save your photo."
}

async function readProfilePhoto(input: unknown) {
  if (!(input instanceof FormData)) {
    throw new Error("Choose a photo.")
  }

  const photo = input.get("photo")
  if (!(photo instanceof Blob)) {
    throw new Error("Choose a photo.")
  }

  const bytes = new Uint8Array(await photo.arrayBuffer())
  assertProfilePhotoBytes(bytes, photo.type)
  return { bytes: Buffer.from(bytes) }
}

export async function updateProfileName(input: unknown) {
  await requireCarWashSession()
  const parsed = nameSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Enter a name with at least 2 characters.")
  }

  try {
    await auth.api.updateUser({
      body: { name: parsed.data },
      headers: await headers(),
    })
  } catch (error) {
    return fail(authErrorMessage(error, "Could not save your name."))
  }

  refreshProfile()
  return ok(undefined)
}

export async function updateProfilePhoto(input: unknown) {
  const { user } = await requireCarWashSession()

  try {
    const photo = await readProfilePhoto(input)
    const image = await uploadCloudinaryProfilePhoto(user.id, photo.bytes)
    await auth.api.updateUser({
      body: { image },
      headers: await headers(),
    })
    refreshProfile()
    return ok({ image })
  } catch (error) {
    return fail(uploadErrorMessage(error))
  }
}

export async function removeProfilePhoto() {
  const { user } = await requireCarWashSession()

  try {
    await auth.api.updateUser({
      body: { image: null },
      headers: await headers(),
    })
    await deleteCloudinaryProfilePhoto(user.id)
  } catch (error) {
    return fail(authErrorMessage(error, "Could not remove your photo."))
  }

  refreshProfile()
  return ok(undefined)
}

export async function changeProfilePassword(input: unknown) {
  await requireCarWashSession()
  const parsed = passwordSchema.safeParse(input)
  if (!parsed.success) {
    return fail(
      "Use your current password and a new password of at least 8 characters."
    )
  }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: false,
      },
      headers: await headers(),
    })
  } catch (error) {
    return fail(authErrorMessage(error, "Could not change your password."))
  }

  return ok(undefined)
}
