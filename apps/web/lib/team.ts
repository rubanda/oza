export const TEAM_ROLES = ["OWNER", "MANAGER"] as const

export type TeamRole = (typeof TEAM_ROLES)[number]

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

export function teamRoleLabel(role: string) {
  return role === "OWNER" ? "Owner" : "Manager"
}

export function isUserActive(user: { isActive?: boolean | null }) {
  return user.isActive !== false
}
