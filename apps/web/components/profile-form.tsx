"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"

import {
  changeProfilePassword,
  removeProfilePhoto,
  updateProfileName,
  updateProfilePhoto,
} from "@/actions/profile"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Input, Label, PasswordInput } from "@/components/ui/field"
import { UserAvatar } from "@/components/user-avatar"
import { fileToProfilePhoto } from "@/lib/profile-photo"

export function ProfileForm({
  name,
  email,
  image,
}: {
  name: string
  email: string
  image: string | null
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState(image)
  const [photoMessage, setPhotoMessage] = useState<string | null>(null)
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false)
  const [nameMessage, setNameMessage] = useState<string | null>(null)
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null)
  const [photoPending, setPhotoPending] = useState(false)
  const [namePending, setNamePending] = useState(false)
  const [passwordPending, setPasswordPending] = useState(false)

  async function onPhotoChange(file: File | undefined) {
    if (!file) return
    setPhotoPending(true)
    setPhotoMessage(null)
    let previewUrl: string | null = null
    try {
      const nextPhoto = await fileToProfilePhoto(file)
      previewUrl = URL.createObjectURL(nextPhoto)
      setPhoto(previewUrl)
      const formData = new FormData()
      formData.set("photo", nextPhoto, "profile.jpg")
      const result = await updateProfilePhoto(formData)
      if (!result.ok) {
        setPhoto(image)
        setPhotoMessage(result.error)
        toast.error(result.error)
      } else {
        setPhoto(result.data.image)
        setPhotoMessage(null)
        toast.success("Profile photo updated")
      }
    } catch (error) {
      setPhoto(image)
      const message =
        error instanceof Error ? error.message : "Could not read that photo."
      setPhotoMessage(message)
      toast.error(message)
    } finally {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      setPhotoPending(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar name={name} image={photo} className="size-20 text-2xl" />
          <div className="flex min-w-0 flex-col gap-2">
            <input
              ref={fileRef}
              id="profile-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              aria-label="Profile photo"
              className="sr-only"
              onChange={(event) => onPhotoChange(event.target.files?.[0])}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                className="min-h-12"
                disabled={photoPending}
                onClick={() => fileRef.current?.click()}
              >
                {photoPending ? "Saving photo..." : "Change photo"}
              </Button>
              {photo ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-12"
                  disabled={photoPending}
                  onClick={() => setConfirmRemovePhoto(true)}
                >
                  Remove
                </Button>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">
              JPG, PNG, or WebP. Cropped to a square.
            </p>
          </div>
        </div>
        {photoMessage ? (
          <p className="text-sm" role="status">
            {photoMessage}
          </p>
        ) : null}
      </section>

      <form
        className="grid gap-3"
        action={async (formData) => {
          setNamePending(true)
          setNameMessage(null)
          const result = await updateProfileName(
            String(formData.get("name") ?? "")
          )
          setNamePending(false)
          if (!result.ok) {
            setNameMessage(result.error)
            toast.error(result.error)
            return
          }
          setNameMessage(null)
          toast.success("Name updated")
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            defaultValue={name}
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={email} disabled readOnly />
        </div>
        {nameMessage ? (
          <p className="text-sm" role="status">
            {nameMessage}
          </p>
        ) : null}
        <Button type="submit" className="min-h-12" disabled={namePending}>
          {namePending ? "Saving..." : "Save name"}
        </Button>
      </form>

      <form
        className="grid gap-3"
        action={async (formData) => {
          const currentPassword = String(formData.get("currentPassword") ?? "")
          const newPassword = String(formData.get("newPassword") ?? "")
          const confirmPassword = String(formData.get("confirmPassword") ?? "")
          setPasswordMessage(null)

          if (newPassword.length < 8) {
            setPasswordMessage("Use at least 8 characters.")
            return
          }

          if (newPassword !== confirmPassword) {
            setPasswordMessage("New passwords do not match.")
            return
          }

          setPasswordPending(true)
          const result = await changeProfilePassword({
            currentPassword,
            newPassword,
          })
          setPasswordPending(false)
          if (!result.ok) {
            setPasswordMessage(result.error)
            toast.error(result.error)
            return
          }
          setPasswordMessage(null)
          toast.success("Password updated")
          const form = document.getElementById(
            "profile-password"
          ) as HTMLFormElement | null
          form?.reset()
        }}
        id="profile-password"
        noValidate
      >
        <div>
          <h2 className="text-base font-medium">Password</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use at least 8 characters.
          </p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="currentPassword">Current password</Label>
          <PasswordInput
            id="currentPassword"
            name="currentPassword"
            autoComplete="current-password"
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="newPassword">New password</Label>
          <PasswordInput
            id="newPassword"
            name="newPassword"
            autoComplete="new-password"
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            required
          />
        </div>
        {passwordMessage ? (
          <p className="text-sm" role="status">
            {passwordMessage}
          </p>
        ) : null}
        <Button type="submit" className="min-h-12" disabled={passwordPending}>
          {passwordPending ? "Saving..." : "Change password"}
        </Button>
      </form>
      <ConfirmDialog
        open={confirmRemovePhoto}
        title="Remove this photo?"
        description="Your profile will go back to the default avatar."
        confirmLabel="Remove photo"
        pending={photoPending}
        pendingLabel="Removing..."
        onCancel={() => {
          if (!photoPending) setConfirmRemovePhoto(false)
        }}
        onConfirm={async () => {
          setPhotoPending(true)
          setPhotoMessage(null)
          const result = await removeProfilePhoto()
          setPhotoPending(false)
          if (!result.ok) {
            setConfirmRemovePhoto(false)
            setPhotoMessage(result.error)
            toast.error(result.error)
            return
          }
          setPhoto(null)
          setConfirmRemovePhoto(false)
          setPhotoMessage(null)
          toast.success("Profile photo removed")
        }}
      />
    </div>
  )
}
