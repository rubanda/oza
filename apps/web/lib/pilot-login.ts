export const PILOT_OWNER_EMAIL = "owner@oza.rw"
export const PILOT_OWNER_PASSWORD = "OzaPilot2026!"

export function shouldShowPilotLogin(env: NodeJS.ProcessEnv = process.env) {
  return env.NODE_ENV !== "production" && env.SHOW_PILOT_LOGIN === "true"
}
