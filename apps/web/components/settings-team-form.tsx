"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import {
  addTeamMember,
  removeTeamMember,
  updateTeamMember,
} from "@/actions/team"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Input, Label, PasswordInput } from "@/components/ui/field"
import { passwordLengthError } from "@/lib/password"
import { teamRoleLabel } from "@/lib/team"

type TeamMember = {
  id: string
  name: string
  email: string
  role: "OWNER" | "MANAGER"
  isActive: boolean
}

export function SettingsTeamForm({
  member,
  isOwner,
}: {
  member?: TeamMember
  isOwner: boolean
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const isNew = !member
  const canEdit = isOwner && member?.role !== "OWNER"
  const canAdd = isOwner && isNew

  return (
    <>
      <form
        className="grid gap-3"
        action={async (formData) => {
          if (isNew) {
            if (!canAdd) return
            const password = String(formData.get("password") ?? "")
            const confirmPassword = String(
              formData.get("confirmPassword") ?? ""
            )
            const lengthError = passwordLengthError(password)
            if (lengthError) {
              setMessage(lengthError)
              return
            }
            if (password !== confirmPassword) {
              setMessage("New passwords do not match.")
              return
            }

            setPending(true)
            const result = await addTeamMember({
              name: String(formData.get("name") ?? ""),
              email: String(formData.get("email") ?? ""),
              password,
            })
            setPending(false)
            if (!result.ok) {
              setMessage(result.error)
              return
            }
            router.push("/dashboard/settings/team")
            startTransition(() => {
              router.refresh()
            })
            return
          }

          if (!canEdit || !member) return
          setPending(true)
          const result = await updateTeamMember({
            id: member.id,
            name: String(formData.get("name") ?? ""),
            isActive: formData.get("isActive") === "on",
          })
          setPending(false)
          if (!result.ok) {
            setMessage(result.error)
            return
          }
          setMessage("Team member saved.")
          startTransition(() => {
            router.refresh()
          })
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            defaultValue={member?.name}
            required
            autoComplete="name"
            disabled={isNew ? !canAdd : !canEdit}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={member?.email}
            required={isNew}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={!isNew || !canAdd}
            readOnly={!isNew}
          />
        </div>
        {member ? (
          <div className="grid gap-2">
            <Label htmlFor="role">Role</Label>
            <Input
              id="role"
              value={teamRoleLabel(member.role)}
              disabled
              readOnly
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Team members sign in as managers. They can log washes, run the
            queue, and close the day. Only the owner can change company
            settings.
          </p>
        )}
        {isNew ? (
          <>
            <div className="grid gap-2">
              <Label htmlFor="password">Starting password</Label>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="new-password"
                required
                disabled={!canAdd}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <PasswordInput
                id="confirmPassword"
                name="confirmPassword"
                autoComplete="new-password"
                required
                disabled={!canAdd}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Share this email and password so they can sign in. They can change
              the password later from Profile. Adding a removed teammate with
              the same email restores their access.
            </p>
          </>
        ) : null}
        {member && canEdit ? (
          <label className="flex min-h-12 items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={member.isActive}
            />
            Active
          </label>
        ) : null}
        {message ? <p className="text-sm">{message}</p> : null}
        {canAdd || canEdit ? (
          <div className="flex gap-2">
            <Button
              type="submit"
              className="min-h-12 flex-1"
              disabled={pending}
            >
              {pending ? "Saving..." : isNew ? "Add team member" : "Save"}
            </Button>
            {member && canEdit ? (
              <Button
                type="button"
                variant="secondary"
                className="min-h-12"
                disabled={pending}
                onClick={() => setConfirmRemove(true)}
              >
                Remove
              </Button>
            ) : null}
          </div>
        ) : null}
      </form>
      {member && canEdit ? (
        <ConfirmDialog
          open={confirmRemove}
          title="Remove this team member?"
          description={member.name}
          confirmLabel="Remove"
          pending={pending}
          pendingLabel="Removing..."
          onCancel={() => {
            if (!pending) setConfirmRemove(false)
          }}
          onConfirm={async () => {
            setPending(true)
            const result = await removeTeamMember(member.id)
            setPending(false)
            if (!result.ok) {
              setConfirmRemove(false)
              setMessage(result.error)
              return
            }
            router.push("/dashboard/settings/team")
            startTransition(() => {
              router.refresh()
            })
          }}
        >
          <p className="text-sm text-muted-foreground">
            They will no longer be able to sign in to this car wash.
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  )
}
