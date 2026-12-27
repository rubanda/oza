"use server"

import { hashPassword } from "better-auth/crypto"
import { and, eq, sql } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { account, carWashes, session, user } from "@/db/schema"
import { fail, ok } from "@/lib/action-result"
import { validateEmail } from "@/lib/auth-validation"
import { createId } from "@/lib/ids"
import { passwordLengthError } from "@/lib/password"
import { revalidateDashboard } from "@/lib/revalidate-dashboard"
import { requireCarWashSession, requireOwnerSession } from "@/lib/session"
import { normalizeEmail, TEAM_ROLES } from "@/lib/team"

const teamRoleSchema = z.enum(TEAM_ROLES)

const teamMemberSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(128),
  role: teamRoleSchema.default("MANAGER"),
})

const teamMemberUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  role: teamRoleSchema,
  isActive: z.boolean(),
})

function refreshTeam() {
  revalidateDashboard()
}

function isUniqueViolation(error: unknown) {
  return Boolean(
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "23505"
  )
}

async function findUserByEmail(email: string) {
  const [existing] = await db
    .select({
      id: user.id,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      carWashId: user.carWashId,
    })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`)
    .limit(1)

  return existing ?? null
}

export async function getTeamData() {
  const { carWashId, user: currentUser } = await requireCarWashSession()
  const members = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      image: user.image,
    })
    .from(user)
    .where(eq(user.carWashId, carWashId))

  members.sort((left, right) => {
    if (left.role !== right.role) {
      return left.role === "OWNER" ? -1 : 1
    }
    return left.name.localeCompare(right.name)
  })

  return { members, currentUserId: currentUser.id }
}

export async function addTeamMember(input: unknown) {
  const { carWashId } = await requireOwnerSession()
  const parsed = teamMemberSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Check the team member details and try again.")
  }

  const email = normalizeEmail(parsed.data.email)
  const emailError = validateEmail(email)
  if (emailError) return fail(emailError)

  const passwordError = passwordLengthError(parsed.data.password)
  if (passwordError) return fail(passwordError)

  const existing = await findUserByEmail(email)
  const hashed = await hashPassword(parsed.data.password)

  if (existing) {
    if (existing.carWashId === carWashId && !existing.isActive) {
      await db.transaction(async (tx) => {
        await tx
          .update(user)
          .set({
            name: parsed.data.name,
            role: parsed.data.role,
            isActive: true,
            updatedAt: new Date(),
          })
          .where(and(eq(user.id, existing.id), eq(user.carWashId, carWashId)))

        const updated = await tx
          .update(account)
          .set({
            password: hashed,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(account.userId, existing.id),
              eq(account.providerId, "credential")
            )
          )
          .returning({ id: account.id })

        if (!updated[0]) {
          await tx.insert(account).values({
            id: createId(),
            accountId: existing.id,
            providerId: "credential",
            userId: existing.id,
            password: hashed,
          })
        }
      })

      refreshTeam()
      return ok({ id: existing.id })
    }

    if (existing.carWashId === carWashId) {
      return fail("That person is already on this team.")
    }
    return fail("That email already has an Oza account.")
  }

  const userId = createId()

  try {
    await db.transaction(async (tx) => {
      await tx.insert(user).values({
        id: userId,
        name: parsed.data.name,
        email,
        emailVerified: true,
        role: parsed.data.role,
        isActive: true,
        carWashId,
      })
      await tx.insert(account).values({
        id: createId(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashed,
      })
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fail("That email already has an Oza account.")
    }
    return fail("Could not add that team member.")
  }

  refreshTeam()
  return ok({ id: userId })
}

export async function updateTeamMember(input: unknown) {
  const { carWashId, user: currentUser } = await requireOwnerSession()
  const parsed = teamMemberUpdateSchema.safeParse(input)
  if (!parsed.success) {
    return fail("Check the team member details and try again.")
  }

  if (parsed.data.id === currentUser.id) {
    return fail("Update your own name and password from Profile.")
  }

  const result = await db.transaction(async (tx) => {
    await tx
      .select({ id: carWashes.id })
      .from(carWashes)
      .where(eq(carWashes.id, carWashId))
      .for("update")

    const [member] = await tx
      .select({
        id: user.id,
        role: user.role,
        isActive: user.isActive,
      })
      .from(user)
      .where(and(eq(user.id, parsed.data.id), eq(user.carWashId, carWashId)))
      .limit(1)

    if (!member) return fail("Team member not found.")

    if (
      member.role === "OWNER" &&
      member.isActive &&
      (parsed.data.role !== "OWNER" || !parsed.data.isActive)
    ) {
      const activeOwners = await tx
        .select({ id: user.id })
        .from(user)
        .where(
          and(
            eq(user.carWashId, carWashId),
            eq(user.role, "OWNER"),
            eq(user.isActive, true)
          )
        )

      if (!activeOwners.some((owner) => owner.id === currentUser.id)) {
        return fail("Only an owner can update team members.")
      }
      if (!activeOwners.some((owner) => owner.id !== member.id)) {
        return fail("At least one active owner is required.")
      }
    }

    await tx
      .update(user)
      .set({
        name: parsed.data.name,
        role: parsed.data.role,
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(user.id, member.id), eq(user.carWashId, carWashId)))

    if (!parsed.data.isActive) {
      await tx.delete(session).where(eq(session.userId, member.id))
    }

    return ok(undefined)
  })

  if (!result.ok) return result

  refreshTeam()
  return ok(undefined)
}

export async function removeTeamMember(id: string) {
  const { carWashId, user: currentUser } = await requireOwnerSession()
  const parsed = z.string().min(1).safeParse(id)
  if (!parsed.success) return fail("Team member not found.")

  if (parsed.data === currentUser.id) {
    return fail("You cannot remove yourself from the team.")
  }

  const result = await db.transaction(async (tx) => {
    await tx
      .select({ id: carWashes.id })
      .from(carWashes)
      .where(eq(carWashes.id, carWashId))
      .for("update")

    const [member] = await tx
      .select({
        id: user.id,
        role: user.role,
        isActive: user.isActive,
      })
      .from(user)
      .where(and(eq(user.id, parsed.data), eq(user.carWashId, carWashId)))
      .limit(1)

    if (!member) return fail("Team member not found.")

    if (member.role === "OWNER" && member.isActive) {
      const activeOwners = await tx
        .select({ id: user.id })
        .from(user)
        .where(
          and(
            eq(user.carWashId, carWashId),
            eq(user.role, "OWNER"),
            eq(user.isActive, true)
          )
        )

      if (!activeOwners.some((owner) => owner.id === currentUser.id)) {
        return fail("Only an owner can update team members.")
      }
      if (!activeOwners.some((owner) => owner.id !== member.id)) {
        return fail("At least one active owner is required.")
      }
    }

    await tx
      .update(user)
      .set({
        isActive: false,
        updatedAt: new Date(),
      })
      .where(and(eq(user.id, member.id), eq(user.carWashId, carWashId)))

    await tx.delete(session).where(eq(session.userId, member.id))

    return ok(undefined)
  })

  if (!result.ok) return result

  refreshTeam()
  return ok(undefined)
}
