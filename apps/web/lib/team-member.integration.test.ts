import "dotenv/config"

import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const carWashId = "test-team-car-wash"
const ownerId = "test-team-owner"

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  refresh: vi.fn(),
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

import { addTeamMember, removeTeamMember } from "@/actions/team"
import { db } from "@/db"
import { carWashes, user } from "@/db/schema"
import { auth } from "@/lib/auth"

const memberEmail = "manager-team@oza.test"
const memberPassword = "TeamPass12"

async function cleanup() {
  await db.delete(user).where(eq(user.carWashId, carWashId))
  await db.delete(user).where(eq(user.id, ownerId))
  await db.delete(user).where(eq(user.email, memberEmail))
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
  })
})
