import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const carWashId = "test-team-car-wash"
const ownerId = "test-team-owner"

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  refresh: vi.fn(),
  updateTag: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: () => unknown) => fn,
}))

vi.mock("@/lib/session", () => ({
  requireOwnerSession: async () => ({
    carWashId,
    isOwner: true,
    user: { id: ownerId },
  }),
  requireCarWashSession: async () => ({
    carWashId,
    isOwner: true,
    user: { id: ownerId },
  }),
}))

import {
  addTeamMember,
  removeTeamMember,
  updateTeamMember,
} from "@/actions/team"
import { db } from "@/db"
import { carWashes, user } from "@/db/schema"
import { auth } from "@/lib/auth"

const memberEmail = "manager-team@oza.test"
const coOwnerEmail = "co-owner-team@oza.test"
const memberPassword = "TeamPass12"

async function cleanup() {
  await db.delete(user).where(eq(user.carWashId, carWashId))
  await db.delete(user).where(eq(user.id, ownerId))
  await db.delete(user).where(eq(user.email, memberEmail))
  await db.delete(user).where(eq(user.email, coOwnerEmail))
  await db.delete(carWashes).where(eq(carWashes.id, carWashId))
}

describe("team members", () => {
  beforeAll(async () => {
    await cleanup()
    await db.insert(carWashes).values({
      id: carWashId,
      name: "Team Test Wash",
      location: "Kigali",
    })
    await db.insert(user).values({
      id: ownerId,
      name: "Team Owner",
      email: "owner-team@oza.test",
      role: "OWNER",
      carWashId,
    })
  })

  afterAll(async () => {
    await cleanup()
  })

  it("lets a new manager sign in, then blocks access after removal", async () => {
    const created = await addTeamMember({
      name: "Aline Manager",
      email: memberEmail,
      password: memberPassword,
    })
    expect(created.ok).toBe(true)

    const signedIn = await auth.api.signInEmail({
      body: {
        email: memberEmail,
        password: memberPassword,
      },
    })
    expect(signedIn.user.email).toBe(memberEmail)
    expect(signedIn.user.role).toBe("MANAGER")
    expect(signedIn.user.carWashId).toBe(carWashId)

    if (!created.ok) return
    const removed = await removeTeamMember(created.data.id)
    expect(removed.ok).toBe(true)

    const [member] = await db
      .select({ isActive: user.isActive })
      .from(user)
      .where(eq(user.id, created.data.id))
    expect(member?.isActive).toBe(false)

    const restored = await addTeamMember({
      name: "Aline Manager",
      email: memberEmail,
      password: "TeamPass34",
    })
    expect(restored.ok).toBe(true)

    const signedInAgain = await auth.api.signInEmail({
      body: {
        email: memberEmail,
        password: "TeamPass34",
      },
    })
    expect(signedInAgain.user.carWashId).toBe(carWashId)

    const [activeMember] = await db
      .select({ isActive: user.isActive })
      .from(user)
      .where(eq(user.id, created.data.id))
    expect(activeMember?.isActive).toBe(true)
  }, 20_000)

  it("creates, promotes, demotes, removes, and restores an owner while protecting self and invalid roles", async () => {
    const createdOwner = await addTeamMember({
      name: "Co Owner",
      email: coOwnerEmail,
      password: memberPassword,
      role: "OWNER",
    })
    expect(createdOwner.ok).toBe(true)
    if (!createdOwner.ok) return

    const signedInOwner = await auth.api.signInEmail({
      body: {
        email: coOwnerEmail,
        password: memberPassword,
      },
    })
    expect(signedInOwner.user.role).toBe("OWNER")

    const demoted = await updateTeamMember({
      id: createdOwner.data.id,
      name: "Co Owner",
      role: "MANAGER",
      isActive: true,
    })
    expect(demoted.ok).toBe(true)

    const [demotedRow] = await db
      .select({ role: user.role })
      .from(user)
      .where(eq(user.id, createdOwner.data.id))
    expect(demotedRow?.role).toBe("MANAGER")

    const promoted = await updateTeamMember({
      id: createdOwner.data.id,
      name: "Co Owner",
      role: "OWNER",
      isActive: true,
    })
    expect(promoted.ok).toBe(true)

    const [promotedRow] = await db
      .select({ role: user.role })
      .from(user)
      .where(eq(user.id, createdOwner.data.id))
    expect(promotedRow?.role).toBe("OWNER")

    const removedOwner = await removeTeamMember(createdOwner.data.id)
    expect(removedOwner.ok).toBe(true)

    const [removedRow] = await db
      .select({ isActive: user.isActive })
      .from(user)
      .where(eq(user.id, createdOwner.data.id))
    expect(removedRow?.isActive).toBe(false)

    const restoredOwner = await addTeamMember({
      name: "Co Owner Restored",
      email: coOwnerEmail,
      password: "TeamPass56",
      role: "OWNER",
    })
    expect(restoredOwner.ok).toBe(true)

    const [restoredRow] = await db
      .select({ isActive: user.isActive, role: user.role, name: user.name })
      .from(user)
      .where(eq(user.id, createdOwner.data.id))
    expect(restoredRow?.isActive).toBe(true)
    expect(restoredRow?.role).toBe("OWNER")
    expect(restoredRow?.name).toBe("Co Owner Restored")

    const selfUpdate = await updateTeamMember({
      id: ownerId,
      name: "Self Change",
      role: "MANAGER",
      isActive: true,
    })
    expect(selfUpdate.ok).toBe(false)

    const selfRemove = await removeTeamMember(ownerId)
    expect(selfRemove.ok).toBe(false)

    const invalidRoleUpdate = await updateTeamMember({
      id: createdOwner.data.id,
      name: "Co Owner",
      role: "ADMIN",
      isActive: true,
    })
    expect(invalidRoleUpdate.ok).toBe(false)

    const invalidRoleCreate = await addTeamMember({
      name: "Bad Role",
      email: "bad-role@oza.test",
      password: memberPassword,
      role: "ADMIN",
    })
    expect(invalidRoleCreate.ok).toBe(false)
  }, 20_000)
})
