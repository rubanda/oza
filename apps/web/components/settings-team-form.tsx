"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  addTeamMember,
  removeTeamMember,
  updateTeamMember,
} from "@/actions/team"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Input, Label, PasswordInput, Select } from "@/components/ui/field"
import { passwordLengthError } from "@/lib/password"
import { statusTextClass } from "@/lib/status"
import { TEAM_ROLES, teamRoleLabel } from "@/lib/team"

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
  isSelf = false,
}: {
  member?: TeamMember
  isOwner: boolean
  isSelf?: boolean
}) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const isNew = !member
  const canEdit = isOwner && !isSelf && Boolean(member)
  const canAdd = isOwner && isNew

  return (
    <>
      <form
        className="grid gap-3"
        action={async (formData) => {
          setMessage(null)
          const submittedName = String(formData.get("name") ?? "").trim()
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
              name: submittedName,
              email: String(formData.get("email") ?? ""),
              password,
              role: String(formData.get("role") ?? "MANAGER"),
            })
            setPending(false)
            if (!result.ok) {
              setMessage(result.error)
              toast.error(result.error)
              return
            }
            toast.success(`${submittedName || "Team member"} added to team`)
            router.push("/dashboard/settings/team")
            return
          }

          if (!canEdit || !member) return
          setPending(true)
          const result = await updateTeamMember({
            id: member.id,
            name: submittedName,
            role: String(formData.get("role") ?? member.role),
            isActive: formData.get("isActive") === "on",
          })
          setPending(false)
          if (!result.ok) {
            setMessage(result.error)
            toast.error(result.error)
            return
          }
          setMessage(null)
          toast.success(`${submittedName || member.name} updated`)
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
        <div className="grid gap-2">
          <Label htmlFor="role">Role</Label>
          <Select
            id="role"
            name="role"
            defaultValue={member?.role ?? "MANAGER"}
            disabled={isNew ? !canAdd : !canEdit}
          >
            {TEAM_ROLES.map((roleOption) => (
              <option key={roleOption} value={roleOption}>
                {teamRoleLabel(roleOption)}
              </option>
            ))}
          </Select>
          <p className="text-sm text-muted-foreground">
            Owners can change company settings and manage the team. Managers can
            log washes, run the queue, and close the day.
          </p>
        </div>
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
        {message ? (
          <p className={cn("text-sm", statusTextClass("danger"))} role="alert">
            {message}
          </p>
        ) : null}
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
                className={cn("min-h-12", statusTextClass("danger"))}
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
              toast.error(result.error)
              return
            }
            toast.success(`${member.name} removed from team`)
            router.push("/dashboard/settings/team")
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
